from __future__ import annotations

from tests.helpers import PASSWORD


def test_health_endpoint_reports_database_connectivity(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["app"] == "NileSky SMS"


def test_login_returns_token_user_and_permissions(client, seed):
    response = client.post(
        "/api/auth/login",
        json={"email": seed.emails["admin"], "password": PASSWORD},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["user"]["role"] == "accountable_manager"
    assert body["user"]["email"] == seed.emails["admin"]
    assert "user:manage" in body["user"]["permissions"]
    assert "risk:accept" in body["user"]["permissions"]


def test_login_rejects_wrong_password(client, seed):
    response = client.post(
        "/api/auth/login",
        json={"email": seed.emails["admin"], "password": "WrongPassword#1"},
    )
    assert response.status_code == 401


def test_protected_endpoints_require_valid_bearer_token(client):
    assert client.get("/api/dashboard/summary").status_code == 401
    assert client.get("/api/dashboard/summary", headers={"Authorization": "Bearer not-a-jwt"}).status_code == 401


def test_me_endpoint_matches_authenticated_user(client, seed, login):
    response = client.get("/api/auth/me", headers=login("safety_manager"))
    assert response.status_code == 200
    body = response.json()
    assert body["email"] == seed.emails["safety_manager"]
    assert body["role"] == "safety_manager"
    assert "report:review" in body["permissions"]


def test_backend_enforces_role_permissions(client, seed, login):
    technician = login("technician")

    assert client.get("/api/admin/users", headers=technician).status_code == 403
    assert client.get("/api/audit-log", headers=technician).status_code == 403

    forbidden_hazard = client.post(
        "/api/hazards",
        headers=technician,
        json={
            "title": "Technician should not create this hazard",
            "description": "This request must be rejected by the backend permission layer.",
            "category": "operational",
            "department_id": seed.departments["BASE"],
            "location_id": None,
            "linked_report_ids": [],
        },
    )
    assert forbidden_hazard.status_code == 403

    admin = login("admin")
    assert client.get("/api/admin/users", headers=admin).status_code == 200
    assert client.get("/api/audit-log", headers=admin).status_code == 200

    # Technicians may read the user directory but not manage it.
    assert client.get("/api/users/assignable", headers=technician).status_code == 200


def test_inactive_account_cannot_sign_in(client, seed, login):
    admin = login("admin")
    response = client.patch(
        f"/api/admin/users/{seed.users['technician']}",
        headers=admin,
        json={"is_active": False},
    )
    assert response.status_code == 200
    assert response.json()["is_active"] is False

    response = client.post(
        "/api/auth/login",
        json={"email": seed.emails["technician"], "password": PASSWORD},
    )
    assert response.status_code == 403


def test_auditors_and_compliance_can_read_audit_trail(client, login):
    for key in ("auditor", "compliance"):
        response = client.get("/api/audit-log", headers=login(key))
        assert response.status_code == 200
