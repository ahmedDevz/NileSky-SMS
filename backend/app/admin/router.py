from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.actions.models import SafetyAction
from app.assurance.models import Audit, SafetyPerformanceIndicator
from app.audit.service import record_audit
from app.change_management.models import ChangeRequest
from app.core.database import get_db
from app.core.deps import require_permission
from app.core.enums import Role
from app.core.models import AppSetting
from app.core.security import hash_password
from app.hazards.models import Hazard
from app.promotion.models import SafetyBulletin, SafetyCampaign, TrainingRecord
from app.reporting.models import SafetyReport
from app.seed import (
    create_demo_records,
    ensure_configuration,
    ensure_demo_users,
    operational_count,
    set_mode,
)
from app.users.models import Department, Location, User
from app.users.schemas import (
    DepartmentCreate,
    DepartmentOut,
    LocationCreate,
    LocationOut,
    UserCreate,
    UserOut,
    UserUpdate,
)

router = APIRouter(prefix="/api/admin", tags=["Administration"])


class SettingsOut(BaseModel):
    data_mode: str
    operational_records: int
    demo_records: int
    demo_available: bool
    demo_users: int
    counts: dict


def settings_payload(db: Session) -> SettingsOut:
    models = {
        "reports": SafetyReport,
        "hazards": Hazard,
        "actions": SafetyAction,
        "change_requests": ChangeRequest,
        "spis": SafetyPerformanceIndicator,
        "audits": Audit,
        "bulletins": SafetyBulletin,
        "campaigns": SafetyCampaign,
        "training_records": TrainingRecord,
    }
    counts = {name: db.scalar(select(func.count()).select_from(model)) or 0 for name, model in models.items()}
    demo_records = 0
    for model in (
        SafetyReport, Hazard, SafetyAction, ChangeRequest, SafetyPerformanceIndicator,
        Audit, SafetyBulletin, SafetyCampaign, TrainingRecord,
    ):
        demo_records += db.scalar(
            select(func.count()).select_from(model).where(model.is_demo.is_(True))
        ) or 0
    mode = db.get(AppSetting, "data_mode")
    return SettingsOut(
        data_mode=mode.value if mode else "clean",
        operational_records=operational_count(db),
        demo_records=demo_records,
        demo_available=operational_count(db) == 0,
        demo_users=db.scalar(select(func.count()).select_from(User).where(User.is_demo.is_(True))) or 0,
        counts=counts,
    )


@router.get("/users", response_model=list[UserOut])
def admin_list_users(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("user:manage")),
):
    return db.scalars(select(User).order_by(User.full_name)).all()


@router.post("/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def admin_create_user(
    payload: UserCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("user:manage")),
):
    if db.scalar(select(User).where(func.lower(User.email) == payload.email.lower())):
        raise HTTPException(status_code=409, detail="A user with this email already exists")
    if payload.department_id and not db.get(Department, payload.department_id):
        raise HTTPException(status_code=400, detail="Department not found")
    user = User(
        email=payload.email.lower(),
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        role=payload.role.value,
        department_id=payload.department_id,
        is_active=True,
        is_demo=False,
    )
    db.add(user)
    db.flush()
    record_audit(db, actor, "user.created", "user", user.id, f"User {user.full_name} created with role {user.role}")
    db.commit()
    db.refresh(user)
    return user


@router.patch("/users/{user_id}", response_model=UserOut)
def admin_update_user(
    user_id: int,
    payload: UserUpdate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("user:manage")),
):
    user = db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    data = payload.model_dump(exclude_unset=True)
    if "department_id" in data and data["department_id"] is not None:
        if not db.get(Department, data["department_id"]):
            raise HTTPException(status_code=400, detail="Department not found")
    if user.id == actor.id:
        if data.get("is_active") is False:
            raise HTTPException(status_code=400, detail="You cannot deactivate your own account")
        if data.get("role") and data["role"] != Role(actor.role):
            raise HTTPException(status_code=400, detail="You cannot change your own role")
    if "role" in data and data["role"] is not None:
        data["role"] = data["role"].value
    if "password" in data:
        password = data.pop("password")
        if password:
            user.hashed_password = hash_password(password)
    for key, value in data.items():
        setattr(user, key, value)
    record_audit(db, actor, "user.updated", "user", user.id, f"User {user.full_name} updated")
    db.commit()
    db.refresh(user)
    return user


@router.post("/departments", response_model=DepartmentOut, status_code=status.HTTP_201_CREATED)
def create_department(
    payload: DepartmentCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("department:manage")),
):
    department = Department(code=payload.code.upper(), name=payload.name.strip(), description=payload.description)
    db.add(department)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Department code or name already exists")
    record_audit(db, actor, "department.created", "department", department.id, f"Department {department.name} created")
    db.commit()
    db.refresh(department)
    return department


@router.post("/locations", response_model=LocationOut, status_code=status.HTTP_201_CREATED)
def create_location(
    payload: LocationCreate,
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("department:manage")),
):
    location = Location(
        code=payload.code.upper(),
        name=payload.name.strip(),
        location_type=payload.location_type.strip(),
        description=payload.description,
    )
    db.add(location)
    try:
        db.flush()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=409, detail="Location code or name already exists")
    record_audit(db, actor, "location.created", "location", location.id, f"Location {location.name} created")
    db.commit()
    db.refresh(location)
    return location


@router.get("/settings", response_model=SettingsOut)
def get_settings(
    db: Session = Depends(get_db),
    _: User = Depends(require_permission("user:manage")),
):
    return settings_payload(db)


@router.post("/demo-data", response_model=SettingsOut)
def load_demo_data(
    db: Session = Depends(get_db),
    actor: User = Depends(require_permission("user:manage")),
):
    if operational_count(db) > 0:
        raise HTTPException(
            status_code=409,
            detail=(
                "Demonstration data can only be loaded into a database with no operational records. "
                "No data has been deleted or modified."
            ),
        )
    ensure_configuration(db)
    ensure_demo_users(db)
    create_demo_records(db)
    set_mode(db, "demo")
    record_audit(
        db, actor, "settings.demo_data_loaded", "app_setting", "demo",
        "Fictional demonstration data loaded through the administration console",
    )
    db.commit()
    return settings_payload(db)
