from __future__ import annotations

import os
import subprocess
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.engine import make_url
from sqlalchemy import text

# The test suite must never touch the development database.
_DATABASE_URL = os.environ.get("DATABASE_URL")
if not _DATABASE_URL:
    raise RuntimeError("Set DATABASE_URL to a local disposable database before running tests")
_PARSED_DATABASE_URL = make_url(_DATABASE_URL)
if _PARSED_DATABASE_URL.database != "nilesky_test":
    os.environ["DATABASE_URL"] = str(_PARSED_DATABASE_URL.set(database="nilesky_test"))
os.environ.setdefault("SECRET_KEY", "test-only-signing-key-not-for-deployment")

from app.core.database import SessionLocal, engine  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.main import app  # noqa: E402
from app.users.models import Department, User  # noqa: E402
from tests.helpers import PASSWORD  # noqa: E402

DEPARTMENTS = [
    ("SAF", "Safety & Quality"),
    ("BASE", "Base Maintenance"),
    ("LINE", "Line Maintenance"),
    ("COMP", "Component Maintenance"),
    ("COMPL", "Compliance"),
    ("TRNG", "Training"),
    ("EXEC", "Executive Office"),
]

USERS = {
    "admin": ("admin@nilesky-demo.com", "Test Accountable Manager", "accountable_manager", "EXEC"),
    "safety_manager": ("safety.manager@nilesky-demo.com", "Test Safety Manager", "safety_manager", "SAF"),
    "safety_officer": ("safety.officer@nilesky-demo.com", "Test Safety Officer", "safety_officer", "SAF"),
    "safety_officer2": ("safety.officer2@nilesky-demo.com", "Second Safety Officer", "safety_officer", "SAF"),
    "maintenance_manager": ("maintenance.manager@nilesky-demo.com", "Test Maintenance Manager", "maintenance_manager", "BASE"),
    "supervisor": ("supervisor@nilesky-demo.com", "Test Line Supervisor", "department_supervisor", "LINE"),
    "compliance": ("compliance@nilesky-demo.com", "Test Compliance Manager", "compliance_manager", "COMPL"),
    "training": ("training@nilesky-demo.com", "Test Training Manager", "training_manager", "TRNG"),
    "technician": ("technician@nilesky-demo.com", "Test Technician", "technician", "BASE"),
    "technician2": ("technician2@nilesky-demo.com", "Second Base Technician", "technician", "BASE"),
    "component_tech": ("component.tech@nilesky-demo.com", "Component Technician", "technician", "COMP"),
    "auditor": ("auditor@nilesky-demo.com", "Test Auditor", "auditor", "COMPL"),
}

TABLES_TO_TRUNCATE = (
    "audit_log, audit_findings, audits, spi_measurements, safety_performance_indicators, "
    "change_hazard_links, change_requests, risk_acceptances, risk_assessments, "
    "report_hazard_links, safety_reports, safety_actions, hazards, "
    "safety_bulletins, safety_campaigns, training_records, app_settings, users, departments, locations"
)


def _assert_test_database() -> None:
    if engine.url.database != "nilesky_test":
        raise RuntimeError("Refusing to run destructive test fixtures outside the nilesky_test database")


@pytest.fixture(scope="session", autouse=True)
def database_schema():
    """Create a clean schema in the dedicated test database using the real migration."""
    _assert_test_database()
    with engine.begin() as connection:
        connection.execute(text("DROP SCHEMA IF EXISTS public CASCADE"))
        connection.execute(text("CREATE SCHEMA public"))
    subprocess.run(["alembic", "upgrade", "head"], check=True)
    yield


@pytest.fixture(autouse=True)
def reset_database(database_schema):
    _assert_test_database()
    with engine.begin() as connection:
        connection.execute(text(f"TRUNCATE {TABLES_TO_TRUNCATE} RESTART IDENTITY CASCADE"))
    yield


@pytest.fixture(scope="session")
def password_hash():
    return hash_password(PASSWORD)


@pytest.fixture()
def seed(reset_database, password_hash):
    with SessionLocal() as db:
        departments: dict[str, Department] = {}
        for code, name in DEPARTMENTS:
            department = Department(code=code, name=name, description=f"{name} test department")
            db.add(department)
            departments[code] = department
        db.flush()

        users: dict[str, User] = {}
        emails: dict[str, str] = {}
        for key, (email, full_name, role, department_code) in USERS.items():
            user = User(
                email=email,
                full_name=full_name,
                hashed_password=password_hash,
                role=role,
                department_id=departments[department_code].id,
                is_active=True,
                is_demo=False,
            )
            db.add(user)
            users[key] = user
            emails[key] = email
        db.commit()

        data = SimpleNamespace(
            departments={code: department.id for code, department in departments.items()},
            users={key: user.id for key, user in users.items()},
            emails=emails,
        )
    return data


@pytest.fixture()
def client():
    return TestClient(app)


@pytest.fixture()
def login(client, seed):
    cache: dict[str, dict[str, str]] = {}

    def _login(key: str) -> dict[str, str]:
        if key not in cache:
            response = client.post(
                "/api/auth/login",
                json={"email": seed.emails[key], "password": PASSWORD},
            )
            assert response.status_code == 200, response.text
            cache[key] = {"Authorization": f"Bearer {response.json()['access_token']}"}
        return cache[key]

    return _login
