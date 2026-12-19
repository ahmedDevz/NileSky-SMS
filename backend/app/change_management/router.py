from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.audit.service import record_audit
from app.change_management.models import ChangeHazardLink, ChangeRequest
from app.change_management.schemas import (
    AuthorizationRequest,
    ChangeCreate,
    ChangeOut,
    ChangeUpdate,
    ImplementationRequest,
    LinkedHazardBrief,
    LinkHazardRequest,
    PostReviewRequest,
)
from app.core.database import get_db
from app.core.deps import department_scope, ensure_department_access, require_permission
from app.core.enums import ChangeStatus
from app.core.references import now_utc
from app.hazards.models import Hazard
from app.hazards.router import ensure_hazard_access
from app.users.models import Department, User

router = APIRouter(prefix="/api/changes", tags=["Management of change"])


def get_change_or_404(db: Session, change_id: int) -> ChangeRequest:
    change = db.get(ChangeRequest, change_id)
    if not change:
        raise HTTPException(status_code=404, detail="Change request not found")
    return change


def ensure_change_access(change: ChangeRequest, user: User) -> None:
    scope = department_scope(user)
    if scope is not None and change.department_id != scope:
        raise HTTPException(status_code=403, detail="This change request belongs to another department")


def linked_hazards(db: Session, change_id: int) -> list[Hazard]:
    return list(
        db.execute(
            select(Hazard)
            .join(ChangeHazardLink, ChangeHazardLink.hazard_id == Hazard.id)
            .where(ChangeHazardLink.change_id == change_id)
            .order_by(Hazard.id)
        ).scalars()
    )


def serialize_change(db: Session, change: ChangeRequest) -> ChangeOut:
    hazards = linked_hazards(db, change.id)
    briefs = []
    for hazard in hazards:
        initial = [a for a in hazard.assessments if a.assessment_type == "initial"]
        latest_initial = max(initial, key=lambda a: a.id) if initial else None
        briefs.append(
            LinkedHazardBrief(
                id=hazard.id,
                reference=hazard.reference,
                title=hazard.title,
                status=hazard.status,
                has_initial_assessment=latest_initial is not None,
                initial_risk_category=latest_initial.risk_category if latest_initial else None,
            )
        )
    return ChangeOut(
        id=change.id,
        reference=change.reference,
        title=change.title,
        description=change.description,
        change_type=change.change_type,
        affected_areas=change.affected_areas,
        safety_impact=change.safety_impact,
        requested_by_id=change.requested_by_id,
        requested_by_name=change.requested_by_name,
        department_id=change.department_id,
        department_name=change.department_name,
        status=change.status,
        authorized_by_id=change.authorized_by_id,
        authorized_by_name=change.authorized_by_name,
        authorization_notes=change.authorization_notes,
        authorized_at=change.authorized_at,
        implementation_notes=change.implementation_notes,
        implemented_at=change.implemented_at,
        post_review_notes=change.post_review_notes,
        post_review_date=change.post_review_date,
        created_at=change.created_at,
        updated_at=change.updated_at,
        is_demo=change.is_demo,
        linked_hazards=briefs,
    )


@router.get("", response_model=list[ChangeOut])
def list_changes(
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("moc:read")),
):
    stmt = select(ChangeRequest).order_by(ChangeRequest.created_at.desc())
    scope = department_scope(user)
    if scope is not None:
        stmt = stmt.where(ChangeRequest.department_id == scope)
    return [serialize_change(db, change) for change in db.scalars(stmt).all()]


@router.post("", response_model=ChangeOut, status_code=status.HTTP_201_CREATED)
def create_change(
    payload: ChangeCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("moc:create")),
):
    if not db.get(Department, payload.department_id):
        raise HTTPException(status_code=400, detail="Department not found")
    ensure_department_access(user, payload.department_id)
    change = ChangeRequest(
        reference=f"TMP-{now_utc().timestamp()}",
        title=payload.title.strip(),
        description=payload.description.strip(),
        change_type=payload.change_type.value,
        affected_areas=payload.affected_areas.strip(),
        safety_impact=payload.safety_impact.strip(),
        requested_by_id=user.id,
        department_id=payload.department_id,
        status=ChangeStatus.DRAFT.value,
    )
    db.add(change)
    db.flush()
    change.reference = f"MOC-{now_utc().year}-{change.id:04d}"
    for hazard_id in dict.fromkeys(payload.linked_hazard_ids):
        hazard = db.get(Hazard, hazard_id)
        if not hazard:
            raise HTTPException(status_code=400, detail=f"Hazard {hazard_id} not found")
        ensure_hazard_access(hazard, user)
        db.add(ChangeHazardLink(change_id=change.id, hazard_id=hazard.id, linked_by_id=user.id))
    record_audit(
        db, user, "moc.created", "change_request", change.id,
        f"Change request {change.reference} created as draft",
    )
    db.commit()
    db.refresh(change)
    return serialize_change(db, change)


@router.get("/{change_id}", response_model=ChangeOut)
def get_change(
    change_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("moc:read")),
):
    change = get_change_or_404(db, change_id)
    ensure_change_access(change, user)
    return serialize_change(db, change)


@router.patch("/{change_id}", response_model=ChangeOut)
def update_change(
    change_id: int,
    payload: ChangeUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("moc:create")),
):
    change = get_change_or_404(db, change_id)
    ensure_change_access(change, user)
    if change.status != ChangeStatus.DRAFT.value:
        raise HTTPException(status_code=409, detail="Only draft change requests can be edited")
    data = payload.model_dump(exclude_unset=True)
    if "department_id" in data and data["department_id"] is not None:
        ensure_department_access(user, data["department_id"])
    if "change_type" in data and data["change_type"] is not None:
        data["change_type"] = data["change_type"].value
    for key, value in data.items():
        setattr(change, key, value)
    record_audit(db, user, "moc.updated", "change_request", change.id, f"Draft {change.reference} updated")
    db.commit()
    db.refresh(change)
    return serialize_change(db, change)


@router.post("/{change_id}/link-hazard", response_model=ChangeOut)
def link_hazard(
    change_id: int,
    payload: LinkHazardRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("moc:create")),
):
    change = get_change_or_404(db, change_id)
    ensure_change_access(change, user)
    if change.status not in (ChangeStatus.DRAFT.value, ChangeStatus.SUBMITTED.value):
        raise HTTPException(status_code=409, detail="Hazards can only be linked before authorization")
    hazard = db.get(Hazard, payload.hazard_id)
    if not hazard:
        raise HTTPException(status_code=404, detail="Hazard not found")
    ensure_hazard_access(hazard, user)
    if db.get(ChangeHazardLink, (change.id, hazard.id)):
        raise HTTPException(status_code=409, detail="Hazard is already linked to this change request")
    db.add(ChangeHazardLink(change_id=change.id, hazard_id=hazard.id, linked_by_id=user.id))
    record_audit(
        db, user, "moc.hazard_linked", "change_request", change.id,
        f"Hazard {hazard.reference} linked to {change.reference}",
    )
    db.commit()
    db.refresh(change)
    return serialize_change(db, change)


@router.post("/{change_id}/submit", response_model=ChangeOut)
def submit_change(
    change_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("moc:create")),
):
    change = get_change_or_404(db, change_id)
    ensure_change_access(change, user)
    if change.status != ChangeStatus.DRAFT.value:
        raise HTTPException(status_code=409, detail="Only draft change requests can be submitted")
    change.status = ChangeStatus.SUBMITTED.value
    record_audit(db, user, "moc.submitted", "change_request", change.id, f"{change.reference} submitted for review")
    db.commit()
    db.refresh(change)
    return serialize_change(db, change)


@router.post("/{change_id}/start-review", response_model=ChangeOut)
def start_review(
    change_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("moc:authorize")),
):
    change = get_change_or_404(db, change_id)
    if change.status != ChangeStatus.SUBMITTED.value:
        raise HTTPException(status_code=409, detail="Only submitted change requests can enter review")
    change.status = ChangeStatus.UNDER_REVIEW.value
    record_audit(db, user, "moc.review_started", "change_request", change.id, f"Review started for {change.reference}")
    db.commit()
    db.refresh(change)
    return serialize_change(db, change)


@router.post("/{change_id}/authorize", response_model=ChangeOut)
def authorize_change(
    change_id: int,
    payload: AuthorizationRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("moc:authorize")),
):
    change = get_change_or_404(db, change_id)
    if change.status not in (ChangeStatus.SUBMITTED.value, ChangeStatus.UNDER_REVIEW.value):
        raise HTTPException(status_code=409, detail="Only submitted or under-review changes can be authorized")
    hazards = linked_hazards(db, change.id)
    if not hazards:
        raise HTTPException(
            status_code=409,
            detail="At least one linked hazard is required before a change can be authorized",
        )
    unassessed = [
        hazard.reference for hazard in hazards
        if not any(a.assessment_type == "initial" for a in hazard.assessments)
    ]
    if unassessed:
        raise HTTPException(
            status_code=409,
            detail=f"Initial risk assessment is missing for: {', '.join(unassessed)}",
        )
    change.status = (
        ChangeStatus.AUTHORIZED.value
        if payload.decision == "approved"
        else ChangeStatus.REJECTED.value
    )
    change.authorized_by_id = user.id
    change.authorization_notes = payload.authorization_notes.strip()
    change.authorized_at = now_utc()
    record_audit(
        db, user, f"moc.{payload.decision}", "change_request", change.id,
        f"Change request {change.reference} {payload.decision}",
        {"authorization_notes": payload.authorization_notes},
    )
    db.commit()
    db.refresh(change)
    return serialize_change(db, change)


@router.post("/{change_id}/implement", response_model=ChangeOut)
def implement_change(
    change_id: int,
    payload: ImplementationRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("moc:implement")),
):
    change = get_change_or_404(db, change_id)
    ensure_change_access(change, user)
    if change.status != ChangeStatus.AUTHORIZED.value:
        raise HTTPException(status_code=409, detail="Only authorized changes can be recorded as implemented")
    change.status = ChangeStatus.IMPLEMENTED.value
    change.implementation_notes = payload.implementation_notes.strip()
    change.implemented_at = now_utc()
    record_audit(
        db, user, "moc.implemented", "change_request", change.id,
        f"Implementation recorded for {change.reference}",
    )
    db.commit()
    db.refresh(change)
    return serialize_change(db, change)


@router.post("/{change_id}/post-review", response_model=ChangeOut)
def post_review(
    change_id: int,
    payload: PostReviewRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("moc:implement")),
):
    change = get_change_or_404(db, change_id)
    ensure_change_access(change, user)
    if change.status != ChangeStatus.IMPLEMENTED.value:
        raise HTTPException(status_code=409, detail="Only implemented changes can receive a post-implementation review")
    change.status = ChangeStatus.POST_REVIEW_COMPLETED.value
    change.post_review_notes = payload.post_review_notes.strip()
    change.post_review_date = payload.post_review_date or now_utc().date()
    record_audit(
        db, user, "moc.post_review_completed", "change_request", change.id,
        f"Post-implementation review completed for {change.reference}",
    )
    db.commit()
    db.refresh(change)
    return serialize_change(db, change)
