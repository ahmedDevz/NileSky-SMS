from __future__ import annotations

from app.core.database import SessionLocal
from app.audit.models import AuditLog


def record_audit(
    db,
    actor,
    action: str,
    entity_type: str,
    entity_id: int | str,
    summary: str,
    details: dict | None = None,
) -> AuditLog:
    log = AuditLog(
        actor_id=actor.id if actor else None,
        actor_name=actor.full_name if actor else "System",
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id),
        summary=summary,
        details=details,
    )
    db.add(log)
    return log


def seed_audit(db, actor, action: str, entity_type: str, entity_id, summary: str) -> None:
    record_audit(db, actor, action, entity_type, entity_id, summary)
