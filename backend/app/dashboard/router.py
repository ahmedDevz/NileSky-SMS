from __future__ import annotations

from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.assurance.models import SafetyPerformanceIndicator
from app.assurance.router import serialize_spi
from app.actions.models import SafetyAction
from app.audit.models import AuditLog
from app.core.database import get_db
from app.core.deps import department_scope, get_current_user
from app.core.enums import ActionStatus, HazardStatus, ReportStatus
from app.core.models import AppSetting
from app.core.permissions import has_permission
from app.hazards.models import Hazard
from app.reporting.models import SafetyReport
from app.users.models import User

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


def report_conditions(user: User):
    conditions = []
    if not has_permission(user.role, "report:read_all"):
        conditions.append(SafetyReport.reporter_id == user.id)
    else:
        scope = department_scope(user)
        if scope is not None:
            conditions.append(SafetyReport.department_id == scope)
    if not has_permission(user.role, "report:confidential"):
        conditions.append(
            or_(SafetyReport.is_confidential.is_(False), SafetyReport.reporter_id == user.id)
        )
    return conditions


def hazard_conditions(user: User):
    scope = department_scope(user)
    return [Hazard.department_id == scope] if scope is not None else []


def action_conditions(user: User):
    scope = department_scope(user)
    if scope is None:
        return []
    return [
        or_(
            SafetyAction.owner_id == user.id,
            SafetyAction.hazard.has(Hazard.department_id == scope),
        )
    ]


def data_mode(db: Session) -> str:
    setting = db.get(AppSetting, "data_mode")
    return setting.value if setting else "clean"


@router.get("/summary")
def dashboard_summary(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    today = date.today()
    r_conditions = report_conditions(user)
    h_conditions = hazard_conditions(user)
    a_conditions = action_conditions(user)

    total_reports = db.scalar(select(func.count()).select_from(SafetyReport).where(*r_conditions)) or 0
    open_reports = db.scalar(
        select(func.count()).select_from(SafetyReport).where(
            *r_conditions,
            SafetyReport.status.in_((ReportStatus.SUBMITTED.value, ReportStatus.UNDER_REVIEW.value)),
        )
    ) or 0

    hazards = list(db.scalars(select(Hazard).where(*h_conditions)).all())
    open_hazard_rows = [h for h in hazards if h.status != HazardStatus.CLOSED.value]
    high_risk = 0
    risk_distribution = {"low": 0, "medium": 0, "high": 0, "unassessed": 0}
    for hazard in open_hazard_rows:
        if not hazard.assessments:
            risk_distribution["unassessed"] += 1
            continue
        latest = max(hazard.assessments, key=lambda assessment: assessment.id)
        risk_distribution[latest.risk_category] = risk_distribution.get(latest.risk_category, 0) + 1
        if latest.risk_category == "high":
            high_risk += 1

    pending_actions = db.scalar(
        select(func.count()).select_from(SafetyAction).where(
            *a_conditions,
            SafetyAction.status.notin_((ActionStatus.VERIFIED.value, ActionStatus.CANCELLED.value)),
        )
    ) or 0
    overdue_actions = db.scalar(
        select(func.count()).select_from(SafetyAction).where(
            *a_conditions,
            SafetyAction.due_date < today,
            SafetyAction.status.notin_((ActionStatus.VERIFIED.value, ActionStatus.CANCELLED.value)),
        )
    ) or 0

    # Six-month reporting trend from real records.
    month_starts = []
    cursor = today.replace(day=1)
    for _ in range(6):
        month_starts.append(cursor)
        cursor = (cursor - timedelta(days=1)).replace(day=1)
    month_starts.reverse()
    start_day = month_starts[0]
    recent_reports = list(
        db.scalars(
            select(SafetyReport).where(
                *r_conditions,
                SafetyReport.created_at >= datetime.combine(start_day, datetime.min.time(), tzinfo=timezone.utc),
            )
        ).all()
    )
    trend = []
    for month_start in month_starts:
        next_month = (month_start.replace(day=28) + timedelta(days=4)).replace(day=1)
        count = sum(1 for report in recent_reports if month_start <= report.created_at.date() < next_month)
        trend.append({
            "month": month_start.strftime("%Y-%m"),
            "label": month_start.strftime("%b %Y"),
            "count": count,
        })

    spis = db.scalars(
        select(SafetyPerformanceIndicator)
        .where(SafetyPerformanceIndicator.is_active.is_(True))
        .order_by(SafetyPerformanceIndicator.code)
    ).all()
    spi_payload = [serialize_spi(spi) for spi in spis]
    on_target = sum(1 for spi in spi_payload if spi.target_status == "on_target")
    off_target = sum(1 for spi in spi_payload if spi.target_status == "off_target")

    activities: list[dict] = []
    if has_permission(user.role, "auditlog:read") or has_permission(user.role, "report:review"):
        logs = db.scalars(select(AuditLog).order_by(AuditLog.created_at.desc()).limit(8)).all()
        activities = [
            {
                "id": log.id,
                "action": log.action,
                "title": log.summary,
                "actor": log.actor_name,
                "timestamp": log.created_at,
                "entity_type": log.entity_type,
                "entity_id": log.entity_id,
            }
            for log in logs
        ]
    else:
        reports = db.scalars(
            select(SafetyReport).where(*r_conditions).order_by(SafetyReport.created_at.desc()).limit(8)
        ).all()
        activities = [
            {
                "id": report.id,
                "action": "report.created",
                "title": f"{report.reference}: {report.title}",
                "actor": report.reporter_name,
                "timestamp": report.created_at,
                "entity_type": "safety_report",
                "entity_id": str(report.id),
            }
            for report in reports
        ]

    demo_present = (
        db.scalar(select(func.count()).select_from(SafetyReport).where(SafetyReport.is_demo.is_(True))) or 0
    ) > 0

    return {
        "data_mode": data_mode(db),
        "is_demo_data_present": demo_present,
        "kpis": {
            "total_reports": total_reports,
            "pending_report_reviews": open_reports,
            "open_hazards": len(open_hazard_rows),
            "high_risk_hazards": high_risk,
            "pending_actions": pending_actions,
            "overdue_actions": overdue_actions,
        },
        "reports_trend": trend,
        "risk_distribution": [
            {"category": category, "count": count}
            for category, count in risk_distribution.items()
            if category != "unassessed"
        ],
        "spi_summary": {
            "total": len(spi_payload),
            "on_target": on_target,
            "off_target": off_target,
            "indicators": [
                {
                    "id": spi.id,
                    "code": spi.code,
                    "name": spi.name,
                    "unit": spi.unit,
                    "latest_value": spi.latest_value,
                    "latest_period": spi.latest_period,
                    "target_value": spi.target_value,
                    "target_status": spi.target_status,
                }
                for spi in spi_payload
            ],
        },
        "recent_activities": activities,
    }
