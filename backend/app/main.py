from __future__ import annotations

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.actions.router import router as actions_router
from app.admin.router import router as admin_router
from app.assurance.router import router as assurance_router
from app.audit.router import router as audit_router
from app.auth.router import router as auth_router
from app.change_management.router import router as change_router
from app.core.config import settings
from app.core.database import get_db
from app.dashboard.router import router as dashboard_router
from app.hazards.router import router as hazards_router
from app.promotion.router import router as promotion_router
from app.reporting.router import router as reporting_router
from app.risk.router import router as risk_router
from app.users.router import router as users_router

app = FastAPI(
    title="NileSky SMS API",
    description=(
        "Academic prototype of a Safety Management System for the fictional NileSky Maintenance Services. "
        "Not an ECAA-approved or regulatory-certified system."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in (
    auth_router,
    users_router,
    dashboard_router,
    reporting_router,
    hazards_router,
    risk_router,
    actions_router,
    change_router,
    assurance_router,
    promotion_router,
    admin_router,
    audit_router,
):
    app.include_router(router)


@app.get("/api/health", tags=["System"])
def health(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {
        "status": "ok",
        "app": settings.app_name,
        "environment": settings.environment,
    }
