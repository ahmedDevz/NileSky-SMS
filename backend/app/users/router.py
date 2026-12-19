from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.router import me_payload
from app.core.database import get_db
from app.core.deps import get_current_user, require_permission
from app.users.models import Department, Location, User
from app.users.schemas import DepartmentOut, LocationOut, MeOut, UserBrief

router = APIRouter(prefix="/api", tags=["Users and organization"])


@router.get("/auth/me", response_model=MeOut)
def read_me(user: User = Depends(get_current_user)):
    return me_payload(user)


@router.get("/users/assignable", response_model=list[UserBrief])
def assignable_users(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("user:read")),
):
    users = db.scalars(select(User).where(User.is_active.is_(True)).order_by(User.full_name)).all()
    return [
        UserBrief(
            id=user.id,
            full_name=user.full_name,
            role=user.role,
            role_label=user.role_label,
            department_name=user.department_name,
        )
        for user in users
    ]


@router.get("/departments", response_model=list[DepartmentOut])
def list_departments(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return db.scalars(select(Department).order_by(Department.name)).all()


@router.get("/locations", response_model=list[LocationOut])
def list_locations(
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    return db.scalars(select(Location).order_by(Location.name)).all()
