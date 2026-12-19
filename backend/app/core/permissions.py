from __future__ import annotations

from app.core.enums import Role

# Central, intentionally small permission catalogue. Backend enforcement is authoritative.
PERMISSIONS: dict[str, str] = {
    "report:create": "Submit safety reports",
    "report:read_all": "View safety reports beyond own submissions",
    "report:review": "Review and classify safety reports",
    "report:confidential": "Access confidential safety reports",
    "hazard:create": "Create hazards",
    "hazard:update": "Update hazard records",
    "hazard:close": "Close hazards after risk acceptance",
    "risk:assess": "Record risk assessments",
    "risk:accept": "Accept residual risk",
    "action:create": "Create safety actions",
    "action:update": "Update safety actions",
    "action:verify": "Verify safety action evidence",
    "moc:create": "Create change requests",
    "moc:read": "View management-of-change records",
    "moc:authorize": "Authorize change requests",
    "moc:implement": "Record change implementation and review",
    "assurance:manage": "Manage SPIs and measurements",
    "audit:manage": "Manage audits and findings",
    "promotion:manage": "Manage bulletins, campaigns and training",
    "user:read": "View the user directory",
    "user:manage": "Manage users and organization settings",
    "department:manage": "Manage departments and locations",
    "auditlog:read": "Read the system audit trail",
}

_ALL = set(PERMISSIONS)

ROLE_PERMISSIONS: dict[str, set[str]] = {
    Role.ACCOUNTABLE_MANAGER.value: {
        "report:create", "report:read_all", "report:confidential",
        "hazard:update", "risk:accept", "action:update", "moc:read",
        "moc:authorize", "moc:implement", "user:read", "user:manage",
        "department:manage", "auditlog:read",
    },
    Role.SAFETY_MANAGER.value: {
        "report:create", "report:read_all", "report:review", "report:confidential",
        "hazard:create", "hazard:update", "hazard:close", "risk:assess",
        "risk:accept", "action:create", "action:update", "action:verify",
        "moc:create", "moc:read", "moc:authorize", "moc:implement",
        "assurance:manage", "audit:manage", "promotion:manage",
        "user:read", "auditlog:read",
    },
    Role.SAFETY_OFFICER.value: {
        "report:create", "report:read_all", "report:review", "report:confidential",
        "hazard:create", "hazard:update", "hazard:close", "risk:assess",
        "action:create", "action:update", "action:verify",
        "moc:create", "moc:read", "moc:implement",
        "assurance:manage", "promotion:manage", "user:read",
    },
    Role.MAINTENANCE_MANAGER.value: {
        "report:create", "report:read_all", "hazard:create", "hazard:update",
        "action:create", "action:update", "moc:create", "moc:read",
        "moc:implement", "user:read",
    },
    Role.DEPARTMENT_SUPERVISOR.value: {
        "report:create", "hazard:create", "hazard:update",
        "action:create", "action:update", "moc:create", "moc:read",
        "moc:implement", "user:read",
    },
    Role.COMPLIANCE_MANAGER.value: {
        "report:create", "report:read_all", "moc:read", "audit:manage",
        "user:read", "auditlog:read",
    },
    Role.TRAINING_MANAGER.value: {
        "report:create", "promotion:manage", "user:read",
    },
    Role.TECHNICIAN.value: {
        "report:create", "action:update", "user:read",
    },
    Role.AUDITOR.value: {
        "report:create", "report:read_all", "moc:read", "audit:manage",
        "user:read", "auditlog:read",
    },
}

# Roles whose operational records are restricted to their department.
DEPARTMENT_SCOPED_ROLES = {
    Role.MAINTENANCE_MANAGER.value,
    Role.DEPARTMENT_SUPERVISOR.value,
    Role.TECHNICIAN.value,
}


def permissions_for_role(role: str) -> list[str]:
    return sorted(ROLE_PERMISSIONS.get(role, set()))


def has_permission(role: str, permission: str) -> bool:
    return permission in ROLE_PERMISSIONS.get(role, set())
