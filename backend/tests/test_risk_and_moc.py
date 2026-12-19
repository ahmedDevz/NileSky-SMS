from __future__ import annotations

from datetime import date, timedelta

import pytest

from app.core.enums import risk_category_for_score
from tests.helpers import add_assessment, create_action, create_hazard, submit_evidence, verify_action


@pytest.mark.parametrize(
    ("score", "expected"),
    [(1, "low"), (4, "low"), (5, "medium"), (12, "medium"), (15, "high"), (25, "high")],
)
def test_project_defined_risk_thresholds(score, expected):
    assert risk_category_for_score(score) == expected


def test_risk_criteria_exposes_documented_matrix(client, login):
    response = client.get("/api/risk/criteria", headers=login("technician"))
    assert response.status_code == 200
    body = response.json()
    assert len(body["matrix"]) == 25
    assert body["thresholds"] == [
        {"category": "low", "min": 1, "max": 4, "label": "Low"},
        {"category": "medium", "min": 5, "max": 12, "label": "Medium"},
        {"category": "high", "min": 15, "max": 25, "label": "High"},
    ]
    assert "NileSky SMS design decisions" in body["note"]

    cell = next(item for item in body["matrix"] if item["likelihood"] == 4 and item["severity"] == 3)
    assert cell["risk_score"] == 12
    assert cell["risk_category"] == "medium"


def test_moc_authorization_requires_linked_assessed_hazard(client, seed, login):
    manager = login("safety_manager")
    officer = login("safety_officer")
    maintenance = login("maintenance_manager")

    unassessed = create_hazard(client, officer, seed.departments["BASE"])
    change_without_assessment = client.post(
        "/api/changes",
        headers=maintenance,
        json={
            "title": "Change linked to an unassessed hazard",
            "description": "This change must not be authorized until the hazard is assessed.",
            "change_type": "process",
            "affected_areas": "Base maintenance planning process",
            "safety_impact": "Authorization depends on a documented hazard assessment.",
            "department_id": seed.departments["BASE"],
            "linked_hazard_ids": [unassessed["id"]],
        },
    )
    assert change_without_assessment.status_code == 201
    change_id = change_without_assessment.json()["id"]

    assert client.post(f"/api/changes/{change_id}/submit", headers=maintenance).status_code == 200
    denied = client.post(
        f"/api/changes/{change_id}/authorize",
        headers=manager,
        json={"decision": "approved", "authorization_notes": "Attempt before assessment."},
    )
    assert denied.status_code == 409
    assert "Initial risk assessment" in denied.json()["detail"]

    # A change with no linked hazard is also blocked.
    empty_change = client.post(
        "/api/changes",
        headers=maintenance,
        json={
            "title": "Change without any linked hazard",
            "description": "This change must not be authorized without a linked hazard.",
            "change_type": "process",
            "affected_areas": "Tool control and stores interfaces",
            "safety_impact": "No linked hazard assessment has been provided.",
            "department_id": seed.departments["BASE"],
            "linked_hazard_ids": [],
        },
    )
    empty_id = empty_change.json()["id"]
    client.post(f"/api/changes/{empty_id}/submit", headers=maintenance)
    blocked = client.post(
        f"/api/changes/{empty_id}/authorize",
        headers=manager,
        json={"decision": "approved", "authorization_notes": "No hazard is linked."},
    )
    assert blocked.status_code == 409
    assert "At least one linked hazard" in blocked.json()["detail"]


def test_complete_management_of_change_workflow(client, seed, login):
    officer = login("safety_officer")
    manager = login("safety_manager")
    maintenance = login("maintenance_manager")

    hazard = create_hazard(client, officer, seed.departments["BASE"])
    add_assessment(client, officer, hazard["id"], 4, 4)

    created = client.post(
        "/api/changes",
        headers=maintenance,
        json={
            "title": "Replace manual tool issue log with an electronic record",
            "description": "Introduce an electronic tool issue and return record for the tool crib.",
            "change_type": "software",
            "affected_areas": "Tool crib issue, return and calibration recall processes",
            "safety_impact": "Improved traceability is expected to reduce tool control discrepancies.",
            "department_id": seed.departments["BASE"],
            "linked_hazard_ids": [hazard["id"]],
        },
    )
    assert created.status_code == 201
    change = created.json()
    assert change["status"] == "draft"
    assert change["reference"].startswith("MOC-")
    assert change["linked_hazards"][0]["has_initial_assessment"] is True

    # Implementation is not allowed before authorization.
    early = client.post(
        f"/api/changes/{change['id']}/implement",
        headers=maintenance,
        json={"implementation_notes": "Attempting implementation before authorization."},
    )
    assert early.status_code == 409

    assert client.post(f"/api/changes/{change['id']}/submit", headers=maintenance).status_code == 200
    assert client.post(f"/api/changes/{change['id']}/start-review", headers=manager).status_code == 200
    authorized = client.post(
        f"/api/changes/{change['id']}/authorize",
        headers=manager,
        json={
            "decision": "approved",
            "authorization_notes": "Approved after review of the linked hazard assessment.",
        },
    )
    assert authorized.status_code == 200
    assert authorized.json()["status"] == "authorized"

    implemented = client.post(
        f"/api/changes/{change['id']}/implement",
        headers=maintenance,
        json={"implementation_notes": "Electronic record deployed and tool crib staff briefed."},
    )
    assert implemented.status_code == 200
    assert implemented.json()["status"] == "implemented"

    reviewed = client.post(
        f"/api/changes/{change['id']}/post-review",
        headers=maintenance,
        json={
            "post_review_notes": "Post-implementation review found the intended control working.",
            "post_review_date": date.today().isoformat(),
        },
    )
    assert reviewed.status_code == 200
    assert reviewed.json()["status"] == "post_review_completed"

    # Completed change requests cannot be edited.
    assert client.patch(
        f"/api/changes/{change['id']}",
        headers=maintenance,
        json={"title": "Editing a completed change is not allowed"},
    ).status_code == 409

    listed = client.get("/api/changes", headers=manager)
    assert listed.status_code == 200
    assert any(item["id"] == change["id"] for item in listed.json())


def test_audit_finding_requires_verified_corrective_action(client, seed, login):
    manager = login("safety_manager")
    technician = login("technician")

    audit_response = client.post(
        "/api/assurance/audits",
        headers=manager,
        json={
            "title": "Test audit of tool control records",
            "scope": "Sample tool issue, return and calibration records for compliance.",
            "scheduled_date": (date.today() + timedelta(days=3)).isoformat(),
            "auditor_id": seed.users["auditor"],
        },
    )
    assert audit_response.status_code == 201
    audit = audit_response.json()
    assert audit["status"] == "planned"

    in_progress = client.patch(
        f"/api/assurance/audits/{audit['id']}",
        headers=manager,
        json={"status": "in_progress"},
    )
    assert in_progress.status_code == 200

    with_finding = client.post(
        f"/api/assurance/audits/{audit['id']}/findings",
        headers=manager,
        json={
            "description": "One sampled tool record lacked a return signature.",
            "severity": "medium",
        },
    )
    assert with_finding.status_code == 201
    finding = with_finding.json()["findings"][0]

    action_response = client.post(
        "/api/actions",
        headers=manager,
        json={
            "hazard_id": None,
            "audit_finding_id": finding["id"],
            "title": "Correct the tool record return signature process",
            "description": "Revise the return process and brief all tool crib staff.",
            "action_type": "corrective",
            "owner_id": seed.users["technician"],
            "due_date": (date.today() + timedelta(days=10)).isoformat(),
        },
    )
    assert action_response.status_code == 201
    action = action_response.json()

    blocked = client.patch(
        f"/api/assurance/findings/{finding['id']}",
        headers=manager,
        json={"status": "closed"},
    )
    assert blocked.status_code == 409
    assert "verified" in blocked.json()["detail"].lower()

    submit_evidence(client, technician, action["id"])
    verify_action(client, manager, action["id"])

    audits = client.get("/api/assurance/audits", headers=manager).json()
    refreshed = next(item for item in audits if item["id"] == audit["id"])
    matching = next(item for item in refreshed["findings"] if item["id"] == finding["id"])
    assert matching["status"] == "closed"
    assert matching["corrective_action_id"] == action["id"]

    completed = client.patch(
        f"/api/assurance/audits/{audit['id']}",
        headers=manager,
        json={"status": "completed", "summary": "Corrective action verified and audit closed."},
    )
    assert completed.status_code == 200
    assert completed.json()["completed_date"] is not None

    reopened = client.patch(
        f"/api/assurance/audits/{audit['id']}",
        headers=manager,
        json={"status": "in_progress"},
    )
    assert reopened.status_code == 409
