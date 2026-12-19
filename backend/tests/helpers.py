from __future__ import annotations

from datetime import date, timedelta

from fastapi.testclient import TestClient

PASSWORD = "Test#2026"


def create_report(client: TestClient, headers: dict, department_id: int, **overrides) -> dict:
    payload = {
        "title": "Test safety report about a maintenance concern",
        "description": "This is a test report description with sufficient detail for validation.",
        "category": "hazard",
        "department_id": department_id,
        "location_id": None,
        "is_confidential": False,
    }
    payload.update(overrides)
    response = client.post("/api/reports", headers=headers, json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def create_hazard(client: TestClient, headers: dict, department_id: int, **overrides) -> dict:
    payload = {
        "title": "Test hazard identified during maintenance",
        "description": "This is a test hazard description with enough detail for validation.",
        "category": "operational",
        "department_id": department_id,
        "location_id": None,
        "linked_report_ids": [],
    }
    payload.update(overrides)
    response = client.post("/api/hazards", headers=headers, json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def add_assessment(
    client: TestClient,
    headers: dict,
    hazard_id: int,
    likelihood: int,
    severity: int,
    assessment_type: str = "initial",
    **overrides,
) -> dict:
    payload = {
        "likelihood": likelihood,
        "severity": severity,
        "rationale": "Test rationale explaining the likelihood and severity selection.",
    }
    payload.update(overrides)
    response = client.post(
        f"/api/hazards/{hazard_id}/assessments?assessment_type={assessment_type}",
        headers=headers,
        json=payload,
    )
    assert response.status_code == 201, response.text
    return response.json()


def create_action(client: TestClient, headers: dict, hazard_id: int, owner_id: int, **overrides) -> dict:
    payload = {
        "hazard_id": hazard_id,
        "audit_finding_id": None,
        "title": "Test mitigation action for the identified hazard",
        "description": "Carry out the test mitigation and retain evidence of completion.",
        "action_type": "mitigation",
        "owner_id": owner_id,
        "due_date": (date.today() + timedelta(days=7)).isoformat(),
    }
    payload.update(overrides)
    response = client.post("/api/actions", headers=headers, json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def submit_evidence(client: TestClient, headers: dict, action_id: int) -> dict:
    response = client.post(
        f"/api/actions/{action_id}/evidence",
        headers=headers,
        json={
            "evidence_summary": "Test evidence summary confirming the action was completed.",
            "evidence_reference": "TEST-EVIDENCE-001",
        },
    )
    assert response.status_code == 200, response.text
    return response.json()


def verify_action(
    client: TestClient,
    headers: dict,
    action_id: int,
    decision: str = "verified",
    notes: str = "Test verification notes recorded independently.",
) -> dict:
    response = client.post(
        f"/api/actions/{action_id}/verify",
        headers=headers,
        json={"decision": decision, "verification_notes": notes},
    )
    assert response.status_code == 200, response.text
    return response.json()


def hazard_with_initial_assessment(
    client: TestClient,
    headers: dict,
    department_id: int,
    likelihood: int = 3,
    severity: int = 3,
    **overrides,
) -> dict:
    hazard = create_hazard(client, headers, department_id, **overrides)
    add_assessment(client, headers, hazard["id"], likelihood, severity, "initial")
    return hazard
