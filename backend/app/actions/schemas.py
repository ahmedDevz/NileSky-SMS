from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.core.enums import ActionType


class ActionCreate(BaseModel):
    hazard_id: int | None = None
    audit_finding_id: int | None = None
    title: str = Field(min_length=5, max_length=200)
    description: str = Field(min_length=10)
    action_type: ActionType = ActionType.MITIGATION
    owner_id: int
    due_date: date


class ActionUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=5, max_length=200)
    description: str | None = Field(default=None, min_length=10)
    owner_id: int | None = None
    due_date: date | None = None


class ProgressUpdate(BaseModel):
    progress: int = Field(ge=0, le=100)
    note: str | None = None


class EvidenceSubmit(BaseModel):
    evidence_summary: str = Field(min_length=10)
    evidence_reference: str | None = Field(default=None, max_length=500)


class VerificationDecision(BaseModel):
    decision: str = Field(pattern="^(verified|rejected)$")
    verification_notes: str = Field(min_length=5)


class ActionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reference: str
    hazard_id: int | None
    hazard_reference: str | None
    audit_finding_id: int | None
    title: str
    description: str
    action_type: str
    owner_id: int
    owner_name: str
    due_date: date
    status: str
    progress: int
    evidence_summary: str | None
    evidence_reference: str | None
    created_by_id: int
    verified_by_id: int | None
    verified_by_name: str | None
    verified_at: datetime | None
    verification_notes: str | None
    completed_at: datetime | None
    created_at: datetime
    updated_at: datetime
    is_overdue: bool
    is_demo: bool
