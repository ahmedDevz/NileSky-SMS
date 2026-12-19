from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.core.enums import BulletinCategory, BulletinStatus, CampaignStatus


class BulletinCreate(BaseModel):
    title: str = Field(min_length=5, max_length=200)
    summary: str = Field(min_length=10)
    content: str = Field(min_length=20)
    category: BulletinCategory
    publish: bool = True


class BulletinOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    summary: str
    content: str
    category: str
    status: str
    published_by_id: int | None
    published_by_name: str | None
    published_at: datetime | None
    created_at: datetime
    is_demo: bool


class CampaignCreate(BaseModel):
    title: str = Field(min_length=5, max_length=200)
    description: str = Field(min_length=10)
    start_date: date
    end_date: date
    owner_id: int
    status: CampaignStatus = CampaignStatus.PLANNED

    @model_validator(mode="after")
    def validate_dates(self):
        if self.end_date < self.start_date:
            raise ValueError("Campaign end date cannot be before its start date")
        return self


class CampaignStatusUpdate(BaseModel):
    status: CampaignStatus


class CampaignOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    title: str
    description: str
    start_date: date
    end_date: date
    status: str
    owner_id: int
    owner_name: str
    created_at: datetime
    is_demo: bool


class TrainingCreate(BaseModel):
    user_id: int
    course_name: str = Field(min_length=3, max_length=200)
    provider: str | None = Field(default=None, max_length=150)
    completed_at: date | None = None
    expiry_date: date | None = None
    notes: str | None = None


class TrainingUpdate(BaseModel):
    completed_at: date | None = None
    expiry_date: date | None = None
    notes: str | None = None


class TrainingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    user_name: str
    course_name: str
    provider: str | None
    completed_at: date | None
    expiry_date: date | None
    status: str
    notes: str | None
    created_at: datetime
    is_demo: bool
