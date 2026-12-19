from __future__ import annotations

# Import every model module so Alembic metadata and relationship resolution see the full schema.
from app.core.database import Base  # noqa: F401
from app.core.models import AppSetting  # noqa: F401
from app.users.models import Department, Location, User  # noqa: F401
from app.reporting.models import ReportHazardLink, SafetyReport  # noqa: F401
from app.hazards.models import Hazard  # noqa: F401
from app.risk.models import RiskAcceptance, RiskAssessment  # noqa: F401
from app.actions.models import SafetyAction  # noqa: F401
from app.change_management.models import ChangeHazardLink, ChangeRequest  # noqa: F401
from app.assurance.models import Audit, AuditFinding, SafetyPerformanceIndicator, SPIMeasurement  # noqa: F401
from app.promotion.models import SafetyBulletin, SafetyCampaign, TrainingRecord  # noqa: F401
from app.audit.models import AuditLog  # noqa: F401
