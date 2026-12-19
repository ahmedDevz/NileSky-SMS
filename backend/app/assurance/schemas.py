from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field

from app.core.enums import (
    AuditStatus,
    FindingSeverity,
    FindingStatus,
    SPIDirection,
    SPIFrequency,
)


class MeasurementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    spi_id: int
    period: str
    value: float
    notes: str | None
    recorded_by_id: int
    recorded_by_name: str
    recorded_at: datetime
    is_demo: bool


class SPICreate(BaseModel):
    code: str = Field(min_length=2, max_length=30)
    name: str = Field(min_length=3, max_length=200)
    definition: str = Field(min_length=10)
    formula: str = Field(min_length=5)
    unit: str = Field(min_length=1, max_length=50)
    data_source: str = Field(min_length=3, max_length=200)
    frequency: SPIFrequency
    owner_id: int
    target_value: float | None = None
    direction: SPIDirection = SPIDirection.LOWER_IS_BETTER


class SPIOut(BaseModel):
    id: int
    code: str
    name: str
    definition: str
    formula: str
    unit: str
    data_source: str
    frequency: str
    owner_id: int
    owner_name: str
    target_value: float | None
    direction: str
    is_active: bool
    is_demo: bool
    latest_value: float | None = None
    latest_period: str | None = None
    target_status: str = "no_target"
    measurements: list[MeasurementOut] = []


class MeasurementCreate(BaseModel):
    period: str = Field(pattern=r"^\d{4}-(0[1-9]|1[0-2]|Q[1-4])$")
    value: float
    notes: str | None = None


class FindingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    audit_id: int
    description: str
    severity: str
    status: str
    corrective_action_id: int | None
    created_at: datetime
    is_demo: bool


class AuditCreate(BaseModel):
    title: str = Field(min_length=5, max_length=200)
    scope: str = Field(min_length=10)
    scheduled_date: date
    auditor_id: int


class AuditUpdate(BaseModel):
    status: AuditStatus
    summary: str | None = None
    completed_date: date | None = None


class AuditOut(BaseModel):
    id: int
    reference: str
    title: str
    scope: str
    scheduled_date: date
    completed_date: date | None
    auditor_id: int
    auditor_name: str
    status: str
    summary: str | None
    is_demo: bool
    created_at: datetime
    findings: list[FindingOut] = []


class FindingCreate(BaseModel):
    description: str = Field(min_length=10)
    severity: FindingSeverity


class FindingUpdate(BaseModel):
    status: FindingStatus
