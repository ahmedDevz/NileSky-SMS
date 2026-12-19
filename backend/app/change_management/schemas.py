from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, Field

from app.core.enums import ChangeType


class ChangeCreate(BaseModel):
    title: str = Field(min_length=5, max_length=200)
    description: str = Field(min_length=20)
    change_type: ChangeType
    affected_areas: str = Field(min_length=10)
    safety_impact: str = Field(min_length=10)
    department_id: int
    linked_hazard_ids: list[int] = []


class ChangeUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=5, max_length=200)
    description: str | None = Field(default=None, min_length=20)
    change_type: ChangeType | None = None
    affected_areas: str | None = Field(default=None, min_length=10)
    safety_impact: str | None = Field(default=None, min_length=10)
    department_id: int | None = None


class LinkHazardRequest(BaseModel):
    hazard_id: int


class AuthorizationRequest(BaseModel):
    decision: str = Field(pattern="^(approved|rejected)$")
    authorization_notes: str = Field(min_length=5)


class ImplementationRequest(BaseModel):
    implementation_notes: str = Field(min_length=10)


class PostReviewRequest(BaseModel):
    post_review_notes: str = Field(min_length=10)
    post_review_date: date | None = None


class LinkedHazardBrief(BaseModel):
    id: int
    reference: str
    title: str
    status: str
    has_initial_assessment: bool
    initial_risk_category: str | None = None


class ChangeOut(BaseModel):
    id: int
    reference: str
    title: str
    description: str
    change_type: str
    affected_areas: str
    safety_impact: str
    requested_by_id: int
    requested_by_name: str
    department_id: int
    department_name: str
    status: str
    authorized_by_id: int | None
    authorized_by_name: str | None
    authorization_notes: str | None
    authorized_at: datetime | None
    implementation_notes: str | None
    implemented_at: datetime | None
    post_review_notes: str | None
    post_review_date: date | None
    created_at: datetime
    updated_at: datetime
    is_demo: bool
    linked_hazards: list[LinkedHazardBrief] = []
