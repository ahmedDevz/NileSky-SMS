from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.audit.service import record_audit
from app.core.database import get_db
from app.core.deps import require_permission, get_current_user
from app.core.enums import (
    ActionStatus,
    AssessmentType,
    HazardStatus,
    RiskCategory,
    Role,
    risk_category_for_score,
)
from app.hazards.models import Hazard
from app.hazards.router import ensure_hazard_access, get_hazard_or_404, latest_assessment
from app.risk.models import RiskAcceptance, RiskAssessment
from app.risk.schemas import (
    AssessmentCreate,
    AssessmentOut,
    MatrixCell,
    RiskAcceptanceCreate,
    RiskCriteriaOut,
)
from app.users.models import User

router = APIRouter(tags=["Risk management"])

LIKELIHOOD_SCALE = [
    {"value": 1, "label": "Rare", "description": "May occur only in exceptional circumstances"},
    {"value": 2, "label": "Unlikely", "description": "Could occur at some time"},
    {"value": 3, "label": "Possible", "description": "Might occur at some time"},
    {"value": 4, "label": "Likely", "description": "Will probably occur in most circumstances"},
    {"value": 5, "label": "Almost Certain", "description": "Expected to occur in most circumstances"},
]
SEVERITY_SCALE = [
    {"value": 1, "label": "Negligible", "description": "No meaningful safety effect"},
    {"value": 2, "label": "Minor", "description": "Limited local effect, no injury"},
    {"value": 3, "label": "Moderate", "description": "Significant disruption or minor injury potential"},
    {"value": 4, "label": "Major", "description": "Serious injury or substantial aircraft/equipment damage potential"},
    {"value": 5, "label": "Catastrophic", "description": "Multiple fatalities or hull loss potential"},
]
THRESHOLDS = [
    {"category": "low", "min": 1, "max": 4, "label": "Low"},
    {"category": "medium", "min": 5, "max": 12, "label": "Medium"},
    {"category": "high", "min": 15, "max": 25, "label": "High"},
]


@router.get("/api/risk/criteria", response_model=RiskCriteriaOut)
def risk_criteria(_: User = Depends(get_current_user)):
    matrix = [
        MatrixCell(
            likelihood=likelihood,
            severity=severity,
            risk_score=likelihood * severity,
            risk_category=risk_category_for_score(likelihood * severity),
        )
        for likelihood in range(1, 6)
        for severity in range(1, 6)
    ]
    return RiskCriteriaOut(
        likelihood_scale=LIKELIHOOD_SCALE,
        severity_scale=SEVERITY_SCALE,
        thresholds=THRESHOLDS,
        matrix=matrix,
        note=(
            "Project-defined 5x5 matrix. Thresholds are NileSky SMS design decisions and are not "
            "presented as universal ICAO or ECAA values."
        ),
    )


@router.get("/api/hazards/{hazard_id}/assessments", response_model=list[AssessmentOut])
def list_assessments(
    hazard_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    hazard = get_hazard_or_404(db, hazard_id)
    ensure_hazard_access(hazard, user)
    return [
        AssessmentOut.model_validate(assessment)
        for assessment in sorted(hazard.assessments, key=lambda a: a.id, reverse=True)
    ]


@router.post(
    "/api/hazards/{hazard_id}/assessments",
    response_model=AssessmentOut,
    status_code=status.HTTP_201_CREATED,
)
def create_assessment(
    hazard_id: int,
    payload: AssessmentCreate,
    assessment_type: AssessmentType = AssessmentType.INITIAL,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("risk:assess")),
):
    hazard = get_hazard_or_404(db, hazard_id)
    ensure_hazard_access(hazard, user)
    initial = latest_assessment(hazard, AssessmentType.INITIAL.value)

    if assessment_type == AssessmentType.INITIAL:
        if hazard.status not in (HazardStatus.OPEN.value, HazardStatus.UNDER_ASSESSMENT.value):
            raise HTTPException(
                status_code=409,
                detail="An initial assessment can only be added while the hazard is open or under assessment",
            )
    else:
        if not initial:
            raise HTTPException(status_code=409, detail="An initial risk assessment is required first")
        if hazard.status in (
            HazardStatus.OPEN.value,
            HazardStatus.UNDER_ASSESSMENT.value,
            HazardStatus.RISK_ACCEPTED.value,
            HazardStatus.CLOSED.value,
        ):
            raise HTTPException(
                status_code=409,
                detail=f"A residual assessment is not allowed at hazard status '{hazard.status}'",
            )
        non_cancelled = [a for a in hazard.actions if a.status != ActionStatus.CANCELLED.value]
        verified = [a for a in non_cancelled if a.status == ActionStatus.VERIFIED.value]
        if not verified:
            raise HTTPException(
                status_code=409,
                detail="Residual risk requires at least one verified safety action with evidence",
            )
        if len(verified) != len(non_cancelled):
            raise HTTPException(
                status_code=409,
                detail="All safety actions must be verified before residual risk is reassessed",
            )

    score = payload.likelihood * payload.severity
    assessment = RiskAssessment(
        hazard_id=hazard.id,
        assessment_type=assessment_type.value,
        likelihood=payload.likelihood,
        severity=payload.severity,
        risk_score=score,
        risk_category=risk_category_for_score(score),
        assessor_id=user.id,
        assessment_date=payload.assessment_date or date.today(),
        rationale=payload.rationale.strip(),
    )
    db.add(assessment)
    hazard.status = (
        HazardStatus.UNDER_ASSESSMENT.value
        if assessment_type == AssessmentType.INITIAL
        else HazardStatus.RESIDUAL_ASSESSED.value
    )
    db.flush()
    record_audit(
        db,
        user,
        f"risk.{assessment_type.value}_assessed",
        "hazard",
        hazard.id,
        f"{assessment_type.value.title()} risk for {hazard.reference} assessed as {assessment.risk_category} ({score})",
        {
            "likelihood": payload.likelihood,
            "severity": payload.severity,
            "risk_score": score,
            "risk_category": assessment.risk_category,
        },
    )
    db.commit()
    db.refresh(assessment)
    return AssessmentOut.model_validate(assessment)


@router.post("/api/hazards/{hazard_id}/accept-risk", response_model=dict)
def accept_risk(
    hazard_id: int,
    payload: RiskAcceptanceCreate,
    db: Session = Depends(get_db),
    user: User = Depends(require_permission("risk:accept")),
):
    hazard = get_hazard_or_404(db, hazard_id)
    ensure_hazard_access(hazard, user)
    if hazard.status != HazardStatus.RESIDUAL_ASSESSED.value:
        raise HTTPException(
            status_code=409,
            detail=(
                "Residual risk must be assessed and awaiting acceptance before it can be accepted "
                f"(current status: {hazard.status})"
            ),
        )
    residual = latest_assessment(hazard, AssessmentType.RESIDUAL.value)
    if not residual:
        raise HTTPException(status_code=409, detail="Residual risk assessment not found")

    if residual.risk_category == RiskCategory.HIGH.value and user.role != Role.ACCOUNTABLE_MANAGER.value:
        raise HTTPException(
            status_code=403,
            detail="High residual risk can only be accepted by the Accountable Manager",
        )

    acceptance = RiskAcceptance(
        hazard_id=hazard.id,
        assessment_id=residual.id,
        accepted_by_id=user.id,
        justification=payload.justification.strip(),
    )
    db.add(acceptance)
    hazard.status = HazardStatus.RISK_ACCEPTED.value
    db.flush()
    record_audit(
        db,
        user,
        "risk.accepted",
        "hazard",
        hazard.id,
        f"Residual risk ({residual.risk_category}, score {residual.risk_score}) accepted for {hazard.reference}",
        {"assessment_id": residual.id, "risk_category": residual.risk_category},
    )
    db.commit()
    return {"message": "Residual risk accepted", "hazard_status": hazard.status}
