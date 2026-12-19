from __future__ import annotations

from datetime import datetime, timezone


def assign_reference(db, obj, prefix: str, column_name: str = "reference") -> None:
    """Assign a human-readable reference after the row has received its database id."""
    db.flush()
    created = getattr(obj, "created_at", None) or datetime.now(timezone.utc)
    setattr(obj, column_name, f"{prefix}-{created.year}-{obj.id:04d}")


def now_utc() -> datetime:
    return datetime.now(timezone.utc)
