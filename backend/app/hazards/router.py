from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.audit.service import record_audit
from app.core.database import get_db
from app.core.deps import department_scope, ensure_department_access, get_current_user, require_permission
from app.core.enums import ActionStatus, HazardStatus
from app.core.permissions import has_permission
from app.core.references import now_utc
from app.hazards.models import Hazard
from app.hazards.schemas import (
    HazardCloseRequest,
    HazardCreate,
    HazardDetail,
    HazardOut,
    HazardUpdate,
    LinkReportRequest,
    LinkedReportBrief,
)
from app.reporting.models import ReportHazardLink, SafetyReport
from app.reporting.router import can_view_report
from app.risk.models import RiskAssessment
from app.risk.schemas import AcceptanceOut, RiskSnapshot
from app.users.models import Department, Location, User

router = APIRouter(prefix="/api/hazards", tags=["Hazard register"])


def get_hazard_or_404(db: Session, hazard_id: int) -> Hazard:
    hazard = db.get(Hazard, hazard_id)
    if not hazard:
        raise HTTPException(status_code=404, detail="Hazard not found")
    return hazard


def ensure_hazard_access(hazard: Hazard, user: User) -> None:
    scope = department_scope(user)
    if scope is not None and hazard.department_id != scope:
        raise HTTPException(status_code=403, detail="This hazard belongs to another department")


def latest_assessment(hazard: Hazard, assessment_type: str) -> RiskAssessment | None:
    matches = [a for a in hazard.assessments if a.assessment_type == assessment_type]
    return max(matches, key=lambda a: a.id) if matches else None


def risk_snapshot(assessment: RiskAssessment | None) -> RiskSnapshot | None:
    if not assessment:
        return None
    return RiskSnapshot(
        id=assessment.id,
        assessment_type=assessment.assessment_type,
        likelihood=assessment.likelihood,
        severity=assessment.severity,
        risk_score=assessment.risk_score,
        risk_category=assessment.risk_category,
        assessment_date=assessment.assessment_date,
        assessor_name=assessment.assessor_name,
        rationale=assessment.rationale,
    )


def serialize_hazard(hazard: Hazard) -> HazardOut:
    open_actions = sum(
        1 for action in hazard.actions if action.status not in (ActionStatus.VERIFIED.value, ActionStatus.CANCELLED.value)
    )
    return HazardOut(
        id=hazard.id,
        reference=hazard.reference,
        title=hazard.title,
        description=hazard.description,
        category=hazard.category,
        department_id=hazard.department_id,
        department_name=hazard.department_name,
        location_id=hazard.location_id,
        location_name=hazard.location_name,
        status=hazard.status,
        created_by_id=hazard.created_by_id,
        created_by_name=hazard.created_by_name,
        closed_at=hazard.closed_at,
        closure_notes=hazard.closure_notes,
        created_at=hazard.created_at,
        updated_at=hazard.updated_at,
        is_demo=hazard.is_demo,
        initial_risk=risk_snapshot(latest_assessment(hazard, "initial")),
        residual_risk=risk_snapshot(latest_assessment(hazard, "residual")),
        action_count=len(hazard.actions),
        open_action_count=open_actions,
    )


def serialize_hazard_detail(db: Session, hazard: Hazard, user: User) -> HazardDetail:
    base = serialize_hazard(hazard)
    reports = db.execute(
        select(SafetyReport)
        .join(ReportHazardLink, ReportHazardLink.report_id == SafetyReport.id)
        .where(ReportHazardLink.hazard_id == hazard.id)
        .order_by(SafetyReport.id)
    ).scalars()
    linked = []
    for report in reports:
        allowed = can_view_report(report, user)
        linked.append(
            LinkedReportBrief(
                id=report.id,
                reference=report.reference,
                title=report.title if allowed else "Confidential report",
                status=report.status,
                is_confidential=report.is_confidential,
                reporter_name=report.reporter_name if allowed else "Protected",
            )
        )
    return HazardDetail(
        **base.model_dump(),
        linked_reports=linked,
        acceptances=[AcceptanceOut.model_validate(a) for a in hazard.acceptances],
    )


@router.get("", response_model=list[HazardOut])
def list_hazards(
    status_filter: str | None = Query(default=None, alias="status"),
    category: str | None = None,
    q: str | None = None,
    limit: int = Query(default=100, le=200),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = select(Hazard).order_by(Hazard.created_at.desc())
    scope = department_scope(user)
    if scope is not None:
        stmt = stmt.where(Hazard.department_id == scope)
    if status_filter:
        stmt = stmt.where(Hazard.status == status_filter)
    if category:
        stmt = stmt.where(Hazard.category == category)
    if q:
        pattern = f"%{q}%"
        stmt = stmt.where(or_(Hazard.title.ilike(pattern), Hazard.reference.ilike(pattern)))
    return [serialize_hazard(hazard) for hazard in db.scalars(stmt.limit(limit)).all()]


@router.post("", response_model=HazardDetail, status_code=status.HTTP_201_CREATED)
def create_hazard(
    payload: HazardCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("hazard:create")),
):
    if not db.get(Department, payload.department_id):
        raise HTTPException(status_code=400, detail="Department not found")
    if payload.location_id and not db.get(Location, payload.location_id):
        raise HTTPException(status_code=400, detail="Location not found")
    ensure_department_access(user, payload.department_id)
    hazard = Hazard(
        reference=f"TMP-{now_utc().timestamp()}",
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category.value,
        department_id=payload.department_id,
        location_id=payload.location_id,
        status=HazardStatus.OPEN.value,
        created_by_id=user.id,
    )
    db.add(hazard)
    db.flush()
    hazard.reference = f"HAZ-{now_utc().year}-{hazard.id:04d}"

    for report_id in dict.fromkeys(payload.linked_report_ids):
        report = db.get(SafetyReport, report_id)
        if not report:
            raise HTTPException(status_code=400, detail=f"Report {report_id} not found")
        if not can_view_report(report, user):
            raise HTTPException(status_code=403, detail=f"Report {report_id} is not accessible to you")
        if department_scope(user) is not None and report.department_id != user.department_id:
            raise HTTPException(status_code=403, detail="Linked report belongs to another department")
        db.add(ReportHazardLink(report_id=report.id, hazard_id=hazard.id, linked_by_id=user.id))

    record_audit(
        db, user, "hazard.created", "hazard", hazard.id,
        f"Hazard {hazard.reference} created",
        {"linked_report_ids": payload.linked_report_ids},
    )
    db.commit()
    db.refresh(hazard)
    return serialize_hazard_detail(db, hazard, user)


@router.get("/{hazard_id}", response_model=HazardDetail)
def get_hazard(
    hazard_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    hazard = get_hazard_or_404(db, hazard_id)
    ensure_hazard_access(hazard, user)
    return serialize_hazard_detail(db, hazard, user)


@router.patch("/{hazard_id}", response_model=HazardDetail)
def update_hazard(
    hazard_id: int,
    payload: HazardUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("hazard:update")),
):
    hazard = get_hazard_or_404(db, hazard_id)
    ensure_hazard_access(hazard, user)
    if hazard.status == HazardStatus.CLOSED.value:
        raise HTTPException(status_code=409, detail="Closed hazards cannot be edited")
    data = payload.model_dump(exclude_unset=True)
    if "department_id" in data and data["department_id"] is not None:
        ensure_department_access(user, data["department_id"])
        if not db.get(Department, data["department_id"]):
            raise HTTPException(status_code=400, detail="Department not found")
    if "location_id" in data and data["location_id"] is not None:
        if not db.get(Location, data["location_id"]):
            raise HTTPException(status_code=400, detail="Location not found")
    if "category" in data and data["category"] is not None:
        data["category"] = data["category"].value
    for key, value in data.items():
        setattr(hazard, key, value)
    record_audit(db, user, "hazard.updated", "hazard", hazard.id, f"Hazard {hazard.reference} updated")
    db.commit()
    db.refresh(hazard)
    return serialize_hazard_detail(db, hazard, user)


@router.post("/{hazard_id}/link-report", response_model=HazardDetail)
def link_report(
    hazard_id: int,
    payload: LinkReportRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("hazard:update")),
):
    hazard = get_hazard_or_404(db, hazard_id)
    ensure_hazard_access(hazard, user)
    if hazard.status == HazardStatus.CLOSED.value:
        raise HTTPException(status_code=409, detail="Closed hazards cannot receive new report links")
    report = db.get(SafetyReport, payload.report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Safety report not found")
    if not can_view_report(report, user):
        raise HTTPException(status_code=403, detail="You are not authorized to access this report")
    if department_scope(user) is not None and report.department_id != user.department_id:
        raise HTTPException(status_code=403, detail="Report belongs to another department")
    existing = db.get(ReportHazardLink, (report.id, hazard.id))
    if existing:
        raise HTTPException(status_code=409, detail="This report is already linked to the hazard")
    db.add(ReportHazardLink(report_id=report.id, hazard_id=hazard.id, linked_by_id=user.id))
    record_audit(
        db, user, "hazard.report_linked", "hazard", hazard.id,
        f"Report {report.reference} linked to hazard {hazard.reference}",
    )
    db.commit()
    db.refresh(hazard)
    return serialize_hazard_detail(db, hazard, user)


@router.post("/{hazard_id}/close", response_model=HazardDetail)
def close_hazard(
    hazard_id: int,
    payload: HazardCloseRequest,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("hazard:close")),
):
    hazard = get_hazard_or_404(db, hazard_id)
    ensure_hazard_access(hazard, user)
    if hazard.status != HazardStatus.RISK_ACCEPTED.value:
        raise HTTPException(
            status_code=409,
            detail=(
                "A hazard can only be closed after its residual risk has been formally accepted "
                f"(current status: {hazard.status})"
            ),
        )
    unverified = [
        action for action in hazard.actions
        if action.status not in (ActionStatus.VERIFIED.value, ActionStatus.CANCELLED.value)
    ]
    if unverified:
        raise HTTPException(
            status_code=409,
            detail="All safety actions must be verified or cancelled before hazard closure",
        )
    if not latest_assessment(hazard, "residual"):
        raise HTTPException(status_code=409, detail="A residual risk assessment is required before closure")
    hazard.status = HazardStatus.CLOSED.value
    hazard.closed_by_id = user.id
    hazard.closed_at = now_utc()
    hazard.closure_notes = payload.closure_notes.strip()
    record_audit(
        db, user, "hazard.closed", "hazard", hazard.id,
        f"Hazard {hazard.reference} closed after authorized risk acceptance",
    )
    db.commit()
    db.refresh(hazard)
    return serialize_hazard_detail(db, hazard, user)
