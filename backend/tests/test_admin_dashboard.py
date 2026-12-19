from __future__ import annotations

from datetime import date, timedelta

from tests.helpers import add_assessment, create_action, create_hazard, create_report


def test_admin_settings_and_non_destructive_demo_load(client, seed, login):
    admin = login("admin")

    settings = client.get("/api/admin/settings", headers=admin)
    assert settings.status_code == 200
    body = settings.json()
    assert body["data_mode"] == "clean"
    assert body["operational_records"] == 0
    assert body["demo_available"] is True
    assert body["demo_records"] == 0

    loaded = client.post("/api/admin/demo-data", headers=admin)
    assert loaded.status_code == 200
    loaded_body = loaded.json()
    assert loaded_body["data_mode"] == "demo"
    assert loaded_body["operational_records"] > 0
    assert loaded_body["demo_records"] > 0
    assert loaded_body["demo_users"] > 0
    assert loaded_body["counts"]["reports"] > 0
    assert loaded_body["counts"]["hazards"] > 0

    # The load operation is non-destructive and refuses to overwrite existing records.
    repeated = client.post("/api/admin/demo-data", headers=admin)
    assert repeated.status_code == 409
    assert "No data has been deleted" in repeated.json()["detail"]

    assert client.get("/api/admin/settings", headers=login("technician")).status_code == 403


def test_admin_user_creation_and_self_protection(client, seed, login):
    admin = login("admin")

    created = client.post(
        "/api/admin/users",
        headers=admin,
        json={
            "email": "new.technician@nilesky-demo.com",
            "full_name": "New Test Technician",
            "password": "NewUser#2026",
            "role": "technician",
            "department_id": seed.departments["BASE"],
        },
    )
    assert created.status_code == 201
    created_user = created.json()
    assert created_user["role"] == "technician"
    assert created_user["is_active"] is True
    assert created_user["is_demo"] is False

    login_response = client.post(
        "/api/auth/login",
        json={"email": "new.technician@nilesky-demo.com", "password": "NewUser#2026"},
    )
    assert login_response.status_code == 200
    assert login_response.json()["user"]["id"] == created_user["id"]

    duplicate = client.post(
        "/api/admin/users",
        headers=admin,
        json={
            "email": "new.technician@nilesky-demo.com",
            "full_name": "Duplicate User",
            "password": "NewUser#2026",
            "role": "technician",
            "department_id": seed.departments["BASE"],
        },
    )
    assert duplicate.status_code == 409

    assert client.patch(
        f"/api/admin/users/{seed.users['admin']}",
        headers=admin,
        json={"is_active": False},
    ).status_code == 400
    assert client.patch(
        f"/api/admin/users/{seed.users['admin']}",
        headers=admin,
        json={"role": "technician"},
    ).status_code == 400


def test_admin_department_and_location_creation(client, seed, login):
    admin = login("admin")

    department = client.post(
        "/api/admin/departments",
        headers=admin,
        json={"code": "QA", "name": "Quality Assurance", "description": "Test QA department"},
    )
    assert department.status_code == 201
    assert department.json()["code"] == "QA"

    duplicate = client.post(
        "/api/admin/departments",
        headers=admin,
        json={"code": "QA", "name": "Quality Assurance Duplicate"},
    )
    assert duplicate.status_code == 409

    location = client.post(
        "/api/admin/locations",
        headers=admin,
        json={
            "code": "TST",
            "name": "Test Workshop",
            "location_type": "workshop",
            "description": "Test location",
        },
    )
    assert location.status_code == 201
    assert location.json()["code"] == "TST"

    assert client.post(
        "/api/admin/departments",
        headers=login("technician"),
        json={"code": "NO", "name": "Not Allowed"},
    ).status_code == 403


def test_audit_trail_records_and_filters_workflow_events(client, seed, login):
    technician = login("technician")
    manager = login("safety_manager")
    report = create_report(client, technician, seed.departments["BASE"])

    response = client.get(
        f"/api/audit-log?entity_type=safety_report&entity_id={report['id']}",
        headers=manager,
    )
    assert response.status_code == 200
    entries = response.json()
    assert entries
    assert entries[0]["action"] == "report.created"
    assert entries[0]["actor_name"] == "Test Technician"
    assert entries[0]["entity_type"] == "safety_report"

    by_action = client.get("/api/audit-log?action=report.created", headers=manager)
    assert by_action.status_code == 200
    assert all(item["action"] == "report.created" for item in by_action.json())

    assert client.get("/api/audit-log", headers=technician).status_code == 403


def test_dashboard_uses_database_records(client, seed, login):
    manager = login("safety_manager")

    empty = client.get("/api/dashboard/summary", headers=manager)
    assert empty.status_code == 200
    empty_body = empty.json()
    assert empty_body["data_mode"] == "clean"
    assert empty_body["kpis"] == {
        "total_reports": 0,
        "pending_report_reviews": 0,
        "open_hazards": 0,
        "high_risk_hazards": 0,
        "pending_actions": 0,
        "overdue_actions": 0,
    }
    assert len(empty_body["reports_trend"]) == 6

    create_report(client, login("technician"), seed.departments["BASE"])
    hazard = create_hazard(client, manager, seed.departments["BASE"])
    add_assessment(client, manager, hazard["id"], 5, 5)
    create_action(
        client,
        manager,
        hazard["id"],
        seed.users["technician"],
        due_date=(date.today() - timedelta(days=1)).isoformat(),
    )

    summary = client.get("/api/dashboard/summary", headers=manager)
    assert summary.status_code == 200
    body = summary.json()
    assert body["kpis"]["total_reports"] == 1
    assert body["kpis"]["pending_report_reviews"] == 1
    assert body["kpis"]["open_hazards"] == 1
    assert body["kpis"]["high_risk_hazards"] == 1
    assert body["kpis"]["pending_actions"] == 1
    assert body["kpis"]["overdue_actions"] == 1
    assert sum(item["count"] for item in body["reports_trend"]) == 1
    distribution = {item["category"]: item["count"] for item in body["risk_distribution"]}
    assert distribution == {"low": 0, "medium": 0, "high": 1}
    assert body["spi_summary"]["total"] == 0
