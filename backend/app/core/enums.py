from __future__ import annotations

from enum import Enum


class Role(str, Enum):
    ACCOUNTABLE_MANAGER = "accountable_manager"
    SAFETY_MANAGER = "safety_manager"
    SAFETY_OFFICER = "safety_officer"
    MAINTENANCE_MANAGER = "maintenance_manager"
    DEPARTMENT_SUPERVISOR = "department_supervisor"
    COMPLIANCE_MANAGER = "compliance_manager"
    TRAINING_MANAGER = "training_manager"
    TECHNICIAN = "technician"
    AUDITOR = "auditor"


ROLE_LABELS: dict[str, str] = {
    Role.ACCOUNTABLE_MANAGER.value: "Accountable Manager",
    Role.SAFETY_MANAGER.value: "Safety Manager",
    Role.SAFETY_OFFICER.value: "Safety Officer",
    Role.MAINTENANCE_MANAGER.value: "Maintenance Manager",
    Role.DEPARTMENT_SUPERVISOR.value: "Department Supervisor",
    Role.COMPLIANCE_MANAGER.value: "Compliance Manager",
    Role.TRAINING_MANAGER.value: "Training Manager",
    Role.TECHNICIAN.value: "Technician / Employee",
    Role.AUDITOR.value: "Auditor",
}


class ReportStatus(str, Enum):
    SUBMITTED = "submitted"
    UNDER_REVIEW = "under_review"
    CLASSIFIED = "classified"
    CLOSED = "closed"
    REJECTED = "rejected"


class ReportCategory(str, Enum):
    HAZARD = "hazard"
    OCCURRENCE = "occurrence"
    NEAR_MISS = "near_miss"
    HUMAN_FACTORS = "human_factors"
    MAINTENANCE_ERROR = "maintenance_error"
    FOD = "fod"
    TOOL_CONTROL = "tool_control"
    PROCEDURAL = "procedural"
    OTHER = "other"


class ReportDisposition(str, Enum):
    HAZARD_INDICATION = "hazard_indication"
    SAFETY_CONCERN = "safety_concern"
    NOT_SAFETY_RELATED = "not_safety_related"


class HazardStatus(str, Enum):
    OPEN = "open"
    UNDER_ASSESSMENT = "under_assessment"
    MITIGATION_IN_PROGRESS = "mitigation_in_progress"
    MITIGATION_VERIFIED = "mitigation_verified"
    RESIDUAL_ASSESSED = "residual_assessed"
    RISK_ACCEPTED = "risk_accepted"
    CLOSED = "closed"


class HazardCategory(str, Enum):
    OPERATIONAL = "operational"
    MAINTENANCE_ERROR = "maintenance_error"
    HUMAN_FACTORS = "human_factors"
    EQUIPMENT = "equipment"
    ENVIRONMENT = "environment"
    PROCEDURAL = "procedural"
    FOD = "fod"
    OTHER = "other"


class AssessmentType(str, Enum):
    INITIAL = "initial"
    RESIDUAL = "residual"


class RiskCategory(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class ActionStatus(str, Enum):
    OPEN = "open"
    IN_PROGRESS = "in_progress"
    EVIDENCE_SUBMITTED = "evidence_submitted"
    VERIFIED = "verified"
    CANCELLED = "cancelled"


class ActionType(str, Enum):
    MITIGATION = "mitigation"
    CORRECTIVE = "corrective"
    PREVENTIVE = "preventive"


class ChangeStatus(str, Enum):
    DRAFT = "draft"
    SUBMITTED = "submitted"
    UNDER_REVIEW = "under_review"
    AUTHORIZED = "authorized"
    REJECTED = "rejected"
    IMPLEMENTED = "implemented"
    POST_REVIEW_COMPLETED = "post_review_completed"


class ChangeType(str, Enum):
    PROCESS = "process"
    EQUIPMENT = "equipment"
    FACILITY = "facility"
    ORGANIZATION = "organization"
    SOFTWARE = "software"
    PROCEDURE = "procedure"
    OTHER = "other"


class SPIFrequency(str, Enum):
    MONTHLY = "monthly"
    QUARTERLY = "quarterly"
    ANNUAL = "annual"


class SPIDirection(str, Enum):
    HIGHER_IS_BETTER = "higher_is_better"
    LOWER_IS_BETTER = "lower_is_better"


class AuditStatus(str, Enum):
    PLANNED = "planned"
    IN_PROGRESS = "in_progress"
    COMPLETED = "completed"


class FindingSeverity(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class FindingStatus(str, Enum):
    OPEN = "open"
    CLOSED = "closed"


class BulletinCategory(str, Enum):
    SAFETY_ALERT = "safety_alert"
    BULLETIN = "bulletin"
    LESSON_LEARNED = "lesson_learned"


class BulletinStatus(str, Enum):
    DRAFT = "draft"
    PUBLISHED = "published"


class CampaignStatus(str, Enum):
    PLANNED = "planned"
    ACTIVE = "active"
    COMPLETED = "completed"


def risk_category_for_score(score: int) -> str:
    """Project-defined 5x5 thresholds, documented in the SMS Manual."""
    if score <= 4:
        return RiskCategory.LOW.value
    if score <= 12:
        return RiskCategory.MEDIUM.value
    return RiskCategory.HIGH.value
