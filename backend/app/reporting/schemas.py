from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.core.enums import ReportCategory, ReportDisposition, ReportStatus


class HazardBrief(BaseModel):
    id: int
    reference: str
    title: str
    status: str


class ReportCreate(BaseModel):
    title: str = Field(min_length=5, max_length=200)
    description: str = Field(min_length=20)
    category: ReportCategory
    department_id: int
    location_id: int | None = None
    is_confidential: bool = False


class ReportReview(BaseModel):
    disposition: ReportDisposition
    review_notes: str = Field(min_length=5)


class ReportOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reference: str
    title: str
    description: str
    category: str
    department_id: int
    department_name: str
    location_id: int | None
    location_name: str | None
    is_confidential: bool
    reporter_id: int
    reporter_name: str
    status: str
    disposition: str | None
    reviewer_id: int | None
    reviewer_name: str | None
    review_notes: str | None
    reviewed_at: datetime | None
    created_at: datetime
    updated_at: datetime
    is_demo: bool
    linked_hazards: list[HazardBrief] = []


class ReportStatusUpdate(BaseModel):
    status: ReportStatus
