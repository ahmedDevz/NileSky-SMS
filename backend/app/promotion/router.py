from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit.service import record_audit
from app.core.database import get_db
from app.core.deps import get_current_user, require_permission
from app.core.enums import BulletinStatus
from app.core.permissions import has_permission
from app.core.references import now_utc
from app.promotion.models import SafetyBulletin, SafetyCampaign, TrainingRecord
from app.promotion.schemas import (
    BulletinCreate,
    BulletinOut,
    CampaignCreate,
    CampaignOut,
    CampaignStatusUpdate,
    TrainingCreate,
    TrainingOut,
    TrainingUpdate,
)
from app.users.models import User

router = APIRouter(prefix="/api/promotion", tags=["Safety promotion"])


@router.get("/bulletins", response_model=list[BulletinOut])
def list_bulletins(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = select(SafetyBulletin).order_by(SafetyBulletin.created_at.desc())
    if not has_permission(user.role, "promotion:manage"):
        stmt = stmt.where(SafetyBulletin.status == BulletinStatus.PUBLISHED.value)
    return db.scalars(stmt).all()


@router.post("/bulletins", response_model=BulletinOut, status_code=status.HTTP_201_CREATED)
def create_bulletin(
    payload: BulletinCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("promotion:manage")),
):
    bulletin = SafetyBulletin(
        title=payload.title.strip(),
        summary=payload.summary.strip(),
        content=payload.content.strip(),
        category=payload.category.value,
        status=BulletinStatus.PUBLISHED.value if payload.publish else BulletinStatus.DRAFT.value,
        published_by_id=user.id if payload.publish else None,
        published_at=now_utc() if payload.publish else None,
    )
    db.add(bulletin)
    db.flush()
    record_audit(
        db, user, "promotion.bulletin_created", "safety_bulletin", bulletin.id,
        f"Safety bulletin '{bulletin.title}' created ({bulletin.status})",
    )
    db.commit()
    db.refresh(bulletin)
    return bulletin


@router.post("/bulletins/{bulletin_id}/publish", response_model=BulletinOut)
def publish_bulletin(
    bulletin_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("promotion:manage")),
):
    bulletin = db.get(SafetyBulletin, bulletin_id)
    if not bulletin:
        raise HTTPException(status_code=404, detail="Safety bulletin not found")
    if bulletin.status == BulletinStatus.PUBLISHED.value:
        raise HTTPException(status_code=409, detail="Bulletin is already published")
    bulletin.status = BulletinStatus.PUBLISHED.value
    bulletin.published_by_id = user.id
    bulletin.published_at = now_utc()
    record_audit(
        db, user, "promotion.bulletin_published", "safety_bulletin", bulletin.id,
        f"Safety bulletin '{bulletin.title}' published",
    )
    db.commit()
    db.refresh(bulletin)
    return bulletin


@router.get("/campaigns", response_model=list[CampaignOut])
def list_campaigns(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return db.scalars(select(SafetyCampaign).order_by(SafetyCampaign.start_date.desc())).all()


@router.post("/campaigns", response_model=CampaignOut, status_code=status.HTTP_201_CREATED)
def create_campaign(
    payload: CampaignCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("promotion:manage")),
):
    if not db.get(User, payload.owner_id):
        raise HTTPException(status_code=400, detail="Campaign owner not found")
    campaign = SafetyCampaign(
        title=payload.title.strip(),
        description=payload.description.strip(),
        start_date=payload.start_date,
        end_date=payload.end_date,
        status=payload.status.value,
        owner_id=payload.owner_id,
    )
    db.add(campaign)
    db.flush()
    record_audit(
        db, user, "promotion.campaign_created", "safety_campaign", campaign.id,
        f"Safety campaign '{campaign.title}' created",
    )
    db.commit()
    db.refresh(campaign)
    return campaign


@router.patch("/campaigns/{campaign_id}/status", response_model=CampaignOut)
def update_campaign_status(
    campaign_id: int,
    payload: CampaignStatusUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("promotion:manage")),
):
    campaign = db.get(SafetyCampaign, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Safety campaign not found")
    campaign.status = payload.status.value
    record_audit(
        db, user, "promotion.campaign_status_updated", "safety_campaign", campaign.id,
        f"Campaign '{campaign.title}' marked {campaign.status}",
    )
    db.commit()
    db.refresh(campaign)
    return campaign


@router.get("/training", response_model=list[TrainingOut])
def list_training(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = select(TrainingRecord).order_by(TrainingRecord.created_at.desc())
    if not has_permission(user.role, "promotion:manage"):
        stmt = stmt.where(TrainingRecord.user_id == user.id)
    return db.scalars(stmt).all()


@router.post("/training", response_model=TrainingOut, status_code=status.HTTP_201_CREATED)
def create_training(
    payload: TrainingCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("promotion:manage")),
):
    if not db.get(User, payload.user_id):
        raise HTTPException(status_code=400, detail="Trainee not found")
    record = TrainingRecord(
        user_id=payload.user_id,
        course_name=payload.course_name.strip(),
        provider=payload.provider.strip() if payload.provider else None,
        completed_at=payload.completed_at,
        expiry_date=payload.expiry_date,
        notes=payload.notes.strip() if payload.notes else None,
        created_by_id=user.id,
    )
    db.add(record)
    db.flush()
    record_audit(
        db, user, "promotion.training_recorded", "training_record", record.id,
        f"Training '{record.course_name}' recorded for {record.user_name}",
    )
    db.commit()
    db.refresh(record)
    return record


@router.patch("/training/{training_id}", response_model=TrainingOut)
def update_training(
    training_id: int,
    payload: TrainingUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("promotion:manage")),
):
    record = db.get(TrainingRecord, training_id)
    if not record:
        raise HTTPException(status_code=404, detail="Training record not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(record, key, value)
    record_audit(
        db, user, "promotion.training_updated", "training_record", record.id,
        f"Training record updated for {record.user_name}",
    )
    db.commit()
    db.refresh(record)
    return record
