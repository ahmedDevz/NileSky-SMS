from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.audit.service import record_audit
from app.core.database import get_db
from app.core.deps import (
    department_scope,
    get_current_user,
    require_permission,
)
from app.core.enums import ReportDisposition, ReportStatus
from app.core.permissions import has_permission
from app.core.references import assign_reference, now_utc
from app.hazards.models import Hazard
from app.reporting.models import ReportHazardLink, SafetyReport
from app.reporting.schemas import HazardBrief, ReportCreate, ReportOut, ReportReview
from app.users.models import Department, Location, User

router = APIRouter(prefix="/api/reports", tags=["Safety reporting"])


def can_view_report(report: SafetyReport, user: User) -> bool:
    if report.is_confidential:
        if report.reporter_id != user.id and not has_permission(user.role, "report:confidential"):
            return False
    if not has_permission(user.role, "report:read_all"):
        return report.reporter_id == user.id
    scope = department_scope(user)
    return scope is None or report.department_id == scope


def get_report_or_404(db: Session, report_id: int) -> SafetyReport:
    report = db.get(SafetyReport, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Safety report not found")
    return report


def serialize_report(db: Session, report: SafetyReport) -> ReportOut:
    out = ReportOut.model_validate(report)
    rows = db.execute(
        select(Hazard)
        .join(ReportHazardLink, ReportHazardLink.hazard_id == Hazard.id)
        .where(ReportHazardLink.report_id == report.id)
        .order_by(Hazard.id)
    ).scalars()
    out.linked_hazards = [
        HazardBrief(id=row.id, reference=row.reference, title=row.title, status=row.status)
        for row in rows
    ]
    return out


@router.get("", response_model=list[ReportOut])
def list_reports(
    status_filter: str | None = Query(default=None, alias="status"),
    category: str | None = None,
    q: str | None = None,
    mine: bool = False,
    limit: int = Query(default=100, le=200),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = select(SafetyReport).order_by(SafetyReport.created_at.desc())
    if not has_permission(user.role, "report:read_all") or mine:
        stmt = stmt.where(SafetyReport.reporter_id == user.id)
    if not has_permission(user.role, "report:confidential"):
        stmt = stmt.where(
            or_(
                SafetyReport.is_confidential.is_(False),
                SafetyReport.reporter_id == user.id,
            )
        )
    scope = department_scope(user)
    if scope is not None and has_permission(user.role, "report:read_all"):
        stmt = stmt.where(SafetyReport.department_id == scope)
    if status_filter:
        stmt = stmt.where(SafetyReport.status == status_filter)
    if category:
        stmt = stmt.where(SafetyReport.category == category)
    if q:
        pattern = f"%{q}%"
        stmt = stmt.where(
            or_(
                SafetyReport.title.ilike(pattern),
                SafetyReport.description.ilike(pattern),
                SafetyReport.reference.ilike(pattern),
            )
        )
    reports = db.scalars(stmt.limit(limit)).all()
    return [serialize_report(db, report) for report in reports]


@router.post("", response_model=ReportOut, status_code=status.HTTP_201_CREATED)
def create_report(
    payload: ReportCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("report:create")),
):
    if not db.get(Department, payload.department_id):
        raise HTTPException(status_code=400, detail="Department not found")
    if payload.location_id and not db.get(Location, payload.location_id):
        raise HTTPException(status_code=400, detail="Location not found")
    if department_scope(user) is not None and payload.department_id != user.department_id:
        raise HTTPException(
            status_code=403,
            detail="You may only submit reports for your own department",
        )

    report = SafetyReport(
        reference=f"TMP-{now_utc().timestamp()}",
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category.value,
        department_id=payload.department_id,
        location_id=payload.location_id,
        is_confidential=payload.is_confidential,
        reporter_id=user.id,
        status=ReportStatus.SUBMITTED.value,
    )
    db.add(report)
    db.flush()
    report.reference = f"RPT-{now_utc().year}-{report.id:04d}"
    record_audit(
        db,
        user,
        "report.created",
        "safety_report",
        report.id,
        f"Safety report {report.reference} submitted",
        {"confidential": report.is_confidential, "category": report.category},
    )
    db.commit()
    db.refresh(report)
    return serialize_report(db, report)


@router.get("/{report_id}", response_model=ReportOut)
def get_report(
    report_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    report = get_report_or_404(db, report_id)
    if not can_view_report(report, user):
        raise HTTPException(status_code=403, detail="You are not authorized to view this report")
    return serialize_report(db, report)


@router.post("/{report_id}/start-review", response_model=ReportOut)
def start_review(
    report_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("report:review")),
):
    report = get_report_or_404(db, report_id)
    if report.status != ReportStatus.SUBMITTED.value:
        raise HTTPException(
            status_code=409,
            detail=f"Only submitted reports can enter review (current: {report.status})",
        )
    report.status = ReportStatus.UNDER_REVIEW.value
    report.reviewer_id = user.id
    record_audit(
        db, user, "report.review_started", "safety_report", report.id,
        f"Review started for report {report.reference}",
    )
    db.commit()
    db.refresh(report)
    return serialize_report(db, report)


@router.post("/{report_id}/review", response_model=ReportOut)
def review_report(
    report_id: int,
    payload: ReportReview,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("report:review")),
):
    report = get_report_or_404(db, report_id)
    if report.status not in (ReportStatus.SUBMITTED.value, ReportStatus.UNDER_REVIEW.value):
        raise HTTPException(
            status_code=409,
            detail=f"Report has already been reviewed or closed (current: {report.status})",
        )
    report.disposition = payload.disposition.value
    report.review_notes = payload.review_notes.strip()
    report.reviewer_id = user.id
    report.reviewed_at = now_utc()
    report.status = (
        ReportStatus.CLOSED.value
        if payload.disposition == ReportDisposition.NOT_SAFETY_RELATED
        else ReportStatus.CLASSIFIED.value
    )
    record_audit(
        db, user, "report.reviewed", "safety_report", report.id,
        f"Report {report.reference} reviewed as {payload.disposition.value}",
        {"disposition": payload.disposition.value},
    )
    db.commit()
    db.refresh(report)
    return serialize_report(db, report)
