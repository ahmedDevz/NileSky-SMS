from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.actions.models import SafetyAction
from app.actions.schemas import (
    ActionCreate,
    ActionOut,
    ActionUpdate,
    EvidenceSubmit,
    ProgressUpdate,
    VerificationDecision,
)
from app.assurance.models import AuditFinding
from app.audit.service import record_audit
from app.core.database import get_db
from app.core.deps import department_scope, ensure_department_access, get_current_user, require_permission
from app.core.enums import ActionStatus, HazardStatus, Role
from app.core.references import now_utc
from app.hazards.models import Hazard
from app.hazards.router import ensure_hazard_access
from app.users.models import User

router = APIRouter(prefix="/api/actions", tags=["Safety actions"])


def get_action_or_404(db: Session, action_id: int) -> SafetyAction:
    action = db.get(SafetyAction, action_id)
    if not action:
        raise HTTPException(status_code=404, detail="Safety action not found")
    return action


def ensure_action_access(action: SafetyAction, user: User) -> None:
    scope = department_scope(user)
    if scope is None:
        return
    if action.owner_id == user.id:
        return
    if action.hazard and action.hazard.department_id == scope:
        return
    raise HTTPException(status_code=403, detail="This safety action is outside your department")


def ensure_action_edit(action: SafetyAction, user: User) -> None:
    ensure_action_access(action, user)
    if user.role == Role.TECHNICIAN.value and action.owner_id != user.id:
        raise HTTPException(status_code=403, detail="Technicians may only update actions assigned to them")


@router.get("", response_model=list[ActionOut])
def list_actions(
    hazard_id: int | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    mine: bool = False,
    overdue: bool = False,
    limit: int = Query(default=100, le=200),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    stmt = select(SafetyAction).order_by(SafetyAction.due_date, SafetyAction.id)
    scope = department_scope(user)
    if scope is not None:
        stmt = stmt.where(
            or_(
                SafetyAction.owner_id == user.id,
                SafetyAction.hazard.has(Hazard.department_id == scope),
            )
        )
    if hazard_id:
        stmt = stmt.where(SafetyAction.hazard_id == hazard_id)
    if status_filter:
        stmt = stmt.where(SafetyAction.status == status_filter)
    if mine:
        stmt = stmt.where(SafetyAction.owner_id == user.id)
    if overdue:
        stmt = stmt.where(
            SafetyAction.due_date < date.today(),
            SafetyAction.status.notin_((ActionStatus.VERIFIED.value, ActionStatus.CANCELLED.value)),
        )
    return [ActionOut.model_validate(action) for action in db.scalars(stmt.limit(limit)).all()]


@router.post("", response_model=ActionOut, status_code=status.HTTP_201_CREATED)
def create_action(
    payload: ActionCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("action:create")),
):
    if not payload.hazard_id and not payload.audit_finding_id:
        raise HTTPException(status_code=400, detail="An action must be linked to a hazard or an audit finding")
    if not db.get(User, payload.owner_id):
        raise HTTPException(status_code=400, detail="Action owner not found")

    hazard = None
    if payload.hazard_id:
        hazard = db.get(Hazard, payload.hazard_id)
        if not hazard:
            raise HTTPException(status_code=404, detail="Hazard not found")
        ensure_hazard_access(hazard, user)
        if not any(a.assessment_type == "initial" for a in hazard.assessments):
            raise HTTPException(
                status_code=409,
                detail="Record an initial risk assessment before creating mitigation actions",
            )
        if hazard.status in (HazardStatus.RISK_ACCEPTED.value, HazardStatus.CLOSED.value):
            raise HTTPException(
                status_code=409,
                detail="Mitigation actions cannot be added after risk acceptance or hazard closure",
            )

    finding = None
    if payload.audit_finding_id:
        finding = db.get(AuditFinding, payload.audit_finding_id)
        if not finding:
            raise HTTPException(status_code=404, detail="Audit finding not found")

    action = SafetyAction(
        reference=f"TMP-{now_utc().timestamp()}",
        hazard_id=payload.hazard_id,
        audit_finding_id=payload.audit_finding_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        action_type=payload.action_type.value,
        owner_id=payload.owner_id,
        due_date=payload.due_date,
        status=ActionStatus.OPEN.value,
        progress=0,
        created_by_id=user.id,
    )
    db.add(action)
    db.flush()
    action.reference = f"ACT-{now_utc().year}-{action.id:04d}"

    if hazard:
        hazard.status = HazardStatus.MITIGATION_IN_PROGRESS.value
    if finding:
        finding.corrective_action_id = action.id

    record_audit(
        db, user, "action.created", "safety_action", action.id,
        f"Safety action {action.reference} created",
        {"hazard_id": payload.hazard_id, "owner_id": payload.owner_id, "due_date": str(payload.due_date)},
    )
    db.commit()
    db.refresh(action)
    return ActionOut.model_validate(action)


@router.get("/{action_id}", response_model=ActionOut)
def get_action(
    action_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    action = get_action_or_404(db, action_id)
    ensure_action_access(action, user)
    return ActionOut.model_validate(action)


@router.patch("/{action_id}", response_model=ActionOut)
def update_action(
    action_id: int,
    payload: ActionUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("action:update")),
):
    action = get_action_or_404(db, action_id)
    ensure_action_edit(action, user)
    if action.status in (ActionStatus.VERIFIED.value, ActionStatus.CANCELLED.value):
        raise HTTPException(status_code=409, detail="Verified or cancelled actions cannot be edited")
    data = payload.model_dump(exclude_unset=True)
    if "owner_id" in data and data["owner_id"] is not None:
        if not db.get(User, data["owner_id"]):
            raise HTTPException(status_code=400, detail="Action owner not found")
    for key, value in data.items():
        setattr(action, key, value)
    record_audit(db, user, "action.updated", "safety_action", action.id, f"Action {action.reference} updated")
    db.commit()
    db.refresh(action)
    return ActionOut.model_validate(action)


@router.post("/{action_id}/progress", response_model=ActionOut)
def update_progress(
    action_id: int,
    payload: ProgressUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("action:update")),
):
    action = get_action_or_404(db, action_id)
    ensure_action_edit(action, user)
    if action.status in (ActionStatus.VERIFIED.value, ActionStatus.CANCELLED.value):
        raise HTTPException(status_code=409, detail="Verified or cancelled actions cannot be updated")
    action.progress = payload.progress
    if action.status != ActionStatus.EVIDENCE_SUBMITTED.value:
        action.status = ActionStatus.IN_PROGRESS.value
    if payload.progress == 100 and action.status == ActionStatus.IN_PROGRESS.value:
        action.status = ActionStatus.IN_PROGRESS.value
    detail = {"progress": payload.progress, "note": payload.note}
    record_audit(
        db, user, "action.progress_updated", "safety_action", action.id,
        f"Progress for {action.reference} updated to {payload.progress}%", detail,
    )
    db.commit()
    db.refresh(action)
    return ActionOut.model_validate(action)


@router.post("/{action_id}/evidence", response_model=ActionOut)
def submit_evidence(
    action_id: int,
    payload: EvidenceSubmit,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("action:update")),
):
    action = get_action_or_404(db, action_id)
    ensure_action_edit(action, user)
    if action.status in (ActionStatus.VERIFIED.value, ActionStatus.CANCELLED.value):
        raise HTTPException(status_code=409, detail="This action is already closed out")
    action.evidence_summary = payload.evidence_summary.strip()
    action.evidence_reference = payload.evidence_reference.strip() if payload.evidence_reference else None
    action.progress = 100
    action.status = ActionStatus.EVIDENCE_SUBMITTED.value
    record_audit(
        db, user, "action.evidence_submitted", "safety_action", action.id,
        f"Evidence submitted for action {action.reference}",
    )
    db.commit()
    db.refresh(action)
    return ActionOut.model_validate(action)


@router.post("/{action_id}/verify", response_model=ActionOut)
def verify_action(
    action_id: int,
    payload: VerificationDecision,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("action:verify")),
):
    action = get_action_or_404(db, action_id)
    ensure_action_access(action, user)
    if action.status != ActionStatus.EVIDENCE_SUBMITTED.value:
        raise HTTPException(
            status_code=409,
            detail="Evidence must be submitted before an action can be verified or rejected",
        )
    if action.owner_id == user.id:
        raise HTTPException(
            status_code=403,
            detail="Segregation of duties: an action owner cannot verify their own action",
        )

    action.verification_notes = payload.verification_notes.strip()
    action.verified_by_id = user.id
    action.verified_at = now_utc()
    if payload.decision == "verified":
        action.status = ActionStatus.VERIFIED.value
        action.completed_at = now_utc()
        if action.audit_finding_id:
            finding = db.get(AuditFinding, action.audit_finding_id)
            if finding:
                finding.status = "closed"
        if action.hazard:
            active = [
                a for a in action.hazard.actions
                if a.status not in (ActionStatus.VERIFIED.value, ActionStatus.CANCELLED.value)
            ]
            if not active:
                action.hazard.status = HazardStatus.MITIGATION_VERIFIED.value
        summary = f"Action {action.reference} verified"
    else:
        action.status = ActionStatus.IN_PROGRESS.value
        action.completed_at = None
        summary = f"Evidence for action {action.reference} rejected; returned to in progress"

    record_audit(
        db, user, f"action.{payload.decision}", "safety_action", action.id, summary,
        {"verification_notes": payload.verification_notes},
    )
    db.commit()
    db.refresh(action)
    return ActionOut.model_validate(action)
