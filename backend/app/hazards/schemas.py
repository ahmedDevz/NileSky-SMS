from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, Field

from app.core.enums import HazardCategory
from app.risk.schemas import AcceptanceOut, RiskSnapshot


class HazardCreate(BaseModel):
    title: str = Field(min_length=5, max_length=200)
    description: str = Field(min_length=20)
    category: HazardCategory
    department_id: int
    location_id: int | None = None
    linked_report_ids: list[int] = []


class HazardUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=5, max_length=200)
    description: str | None = Field(default=None, min_length=20)
    category: HazardCategory | None = None
    department_id: int | None = None
    location_id: int | None = None


class LinkReportRequest(BaseModel):
    report_id: int


class HazardCloseRequest(BaseModel):
    closure_notes: str = Field(min_length=10)


class LinkedReportBrief(BaseModel):
    id: int
    reference: str
    title: str
    status: str
    is_confidential: bool
    reporter_name: str


class HazardOut(BaseModel):
    id: int
    reference: str
    title: str
    description: str
    category: str
    department_id: int
    department_name: str
    location_id: int | None
    location_name: str | None
    status: str
    created_by_id: int
    created_by_name: str
    closed_at: datetime | None
    closure_notes: str | None
    created_at: datetime
    updated_at: datetime
    is_demo: bool
    initial_risk: RiskSnapshot | None = None
    residual_risk: RiskSnapshot | None = None
    action_count: int = 0
    open_action_count: int = 0


class HazardDetail(HazardOut):
    linked_reports: list[LinkedReportBrief] = []
    acceptances: list[AcceptanceOut] = []
