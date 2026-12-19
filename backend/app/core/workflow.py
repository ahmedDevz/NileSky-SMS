from __future__ import annotations

from fastapi import HTTPException, status


def require_status(obj, allowed: set[str], entity: str) -> None:
    if obj.status not in allowed:
        allowed_text = ", ".join(sorted(allowed))
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                f"Invalid {entity} state transition: current status '{obj.status}' "
                f"does not allow this operation (allowed: {allowed_text})"
            ),
        )


def require_not_status(obj, forbidden: set[str], entity: str) -> None:
    if obj.status in forbidden:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"The {entity} is '{obj.status}' and can no longer be changed in this way",
        )
