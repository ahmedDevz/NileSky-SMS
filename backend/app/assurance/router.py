from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.assurance.models import Audit, AuditFinding, SafetyPerformanceIndicator, SPIMeasurement
from app.assurance.schemas import (
    AuditCreate,
    AuditOut,
    AuditUpdate,
    FindingCreate,
    FindingOut,
    FindingUpdate,
    MeasurementCreate,
    MeasurementOut,
    SPICreate,
    SPIOut,
)
from app.audit.service import record_audit
from app.core.database import get_db
from app.core.deps import get_current_user, require_permission
from app.core.references import now_utc
from app.users.models import User

router = APIRouter(prefix="/api/assurance", tags=["Safety assurance"])


def serialize_spi(spi: SafetyPerformanceIndicator) -> SPIOut:
    measurements = sorted(spi.measurements, key=lambda m: m.id)
    latest = measurements[-1] if measurements else None
    latest_value = latest.value if latest else None
    target_status = "no_target"
    if latest and spi.target_value is not None:
        if spi.direction == "higher_is_better":
            target_status = "on_target" if latest.value >= spi.target_value else "off_target"
        else:
            target_status = "on_target" if latest.value <= spi.target_value else "off_target"
    return SPIOut(
        id=spi.id,
        code=spi.code,
        name=spi.name,
        definition=spi.definition,
        formula=spi.formula,
        unit=spi.unit,
        data_source=spi.data_source,
        frequency=spi.frequency,
        owner_id=spi.owner_id,
        owner_name=spi.owner_name,
        target_value=spi.target_value,
        direction=spi.direction,
        is_active=spi.is_active,
        is_demo=spi.is_demo,
        latest_value=latest_value,
        latest_period=latest.period if latest else None,
        target_status=target_status,
        measurements=[MeasurementOut.model_validate(m) for m in measurements],
    )


def serialize_audit(audit: Audit) -> AuditOut:
    return AuditOut(
        id=audit.id,
        reference=audit.reference,
        title=audit.title,
        scope=audit.scope,
        scheduled_date=audit.scheduled_date,
        completed_date=audit.completed_date,
        auditor_id=audit.auditor_id,
        auditor_name=audit.auditor_name,
        status=audit.status,
        summary=audit.summary,
        is_demo=audit.is_demo,
        created_at=audit.created_at,
        findings=[FindingOut.model_validate(f) for f in audit.findings],
    )


@router.get("/spis", response_model=list[SPIOut])
def list_spis(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    spis = db.scalars(select(SafetyPerformanceIndicator).order_by(SafetyPerformanceIndicator.code)).all()
    return [serialize_spi(spi) for spi in spis]


@router.post("/spis", response_model=SPIOut, status_code=status.HTTP_201_CREATED)
def create_spi(
    payload: SPICreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("assurance:manage")),
):
    if not db.get(User, payload.owner_id):
        raise HTTPException(status_code=400, detail="SPI owner not found")
    spi = SafetyPerformanceIndicator(
        code=payload.code.strip().upper(),
        name=payload.name.strip(),
        definition=payload.definition.strip(),
        formula=payload.formula.strip(),
        unit=payload.unit.strip(),
        data_source=payload.data_source.strip(),
        frequency=payload.frequency.value,
        owner_id=payload.owner_id,
        target_value=payload.target_value,
        direction=payload.direction.value,
    )
    db.add(spi)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="An indicator with this code already exists")
    record_audit(db, user, "spi.created", "spi", spi.id, f"SPI {spi.code} created")
    db.commit()
    db.refresh(spi)
    return serialize_spi(spi)


@router.post("/spis/{spi_id}/measurements", response_model=SPIOut, status_code=status.HTTP_201_CREATED)
def add_measurement(
    spi_id: int,
    payload: MeasurementCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("assurance:manage")),
):
    spi = db.get(SafetyPerformanceIndicator, spi_id)
    if not spi:
        raise HTTPException(status_code=404, detail="SPI not found")
    measurement = SPIMeasurement(
        spi_id=spi.id,
        period=payload.period,
        value=payload.value,
        notes=payload.notes.strip() if payload.notes else None,
        recorded_by_id=user.id,
    )
    db.add(measurement)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="A measurement already exists for this period")
    record_audit(
        db, user, "spi.measurement_recorded", "spi", spi.id,
        f"Measurement {payload.value} {spi.unit} recorded for {spi.code} ({payload.period})",
    )
    db.commit()
    db.refresh(spi)
    return serialize_spi(spi)


@router.get("/audits", response_model=list[AuditOut])
def list_audits(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    audits = db.scalars(select(Audit).order_by(Audit.scheduled_date.desc())).all()
    return [serialize_audit(audit) for audit in audits]


@router.post("/audits", response_model=AuditOut, status_code=status.HTTP_201_CREATED)
def create_audit(
    payload: AuditCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("audit:manage")),
):
    if not db.get(User, payload.auditor_id):
        raise HTTPException(status_code=400, detail="Auditor not found")
    audit = Audit(
        reference=f"TMP-{now_utc().timestamp()}",
        title=payload.title.strip(),
        scope=payload.scope.strip(),
        scheduled_date=payload.scheduled_date,
        auditor_id=payload.auditor_id,
        status="planned",
    )
    db.add(audit)
    db.flush()
    audit.reference = f"AUD-{now_utc().year}-{audit.id:04d}"
    record_audit(db, user, "audit.created", "audit", audit.id, f"Audit {audit.reference} planned")
    db.commit()
    db.refresh(audit)
    return serialize_audit(audit)


@router.patch("/audits/{audit_id}", response_model=AuditOut)
def update_audit(
    audit_id: int,
    payload: AuditUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("audit:manage")),
):
    audit = db.get(Audit, audit_id)
    if not audit:
        raise HTTPException(status_code=404, detail="Audit not found")
    if audit.status == "completed" and payload.status != "completed":
        raise HTTPException(status_code=409, detail="Completed audits cannot be reopened in this prototype")
    audit.status = payload.status.value
    if payload.summary is not None:
        audit.summary = payload.summary.strip()
    if payload.status == "completed":
        audit.completed_date = payload.completed_date or now_utc().date()
    record_audit(db, user, "audit.updated", "audit", audit.id, f"Audit {audit.reference} marked {audit.status}")
    db.commit()
    db.refresh(audit)
    return serialize_audit(audit)


@router.post("/audits/{audit_id}/findings", response_model=AuditOut, status_code=status.HTTP_201_CREATED)
def add_finding(
    audit_id: int,
    payload: FindingCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("audit:manage")),
):
    audit = db.get(Audit, audit_id)
    if not audit:
        raise HTTPException(status_code=404, detail="Audit not found")
    finding = AuditFinding(
        audit_id=audit.id,
        description=payload.description.strip(),
        severity=payload.severity.value,
        status="open",
    )
    db.add(finding)
    db.flush()
    record_audit(
        db, user, "audit.finding_created", "audit_finding", finding.id,
        f"Finding recorded against audit {audit.reference}",
    )
    db.commit()
    db.refresh(audit)
    return serialize_audit(audit)


@router.patch("/findings/{finding_id}", response_model=FindingOut)
def update_finding(
    finding_id: int,
    payload: FindingUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("audit:manage")),
):
    finding = db.get(AuditFinding, finding_id)
    if not finding:
        raise HTTPException(status_code=404, detail="Audit finding not found")
    if payload.status.value == "closed" and finding.corrective_action_id:
        action = finding.corrective_action
        if action and action.status != "verified":
            raise HTTPException(
                status_code=409,
                detail="The linked corrective action must be verified before closing this finding",
            )
    finding.status = payload.status.value
    record_audit(
        db, user, "audit.finding_updated", "audit_finding", finding.id,
        f"Finding marked {finding.status}",
    )
    db.commit()
    db.refresh(finding)
    return FindingOut.model_validate(finding)
