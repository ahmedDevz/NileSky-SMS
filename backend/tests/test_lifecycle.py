from __future__ import annotations

from datetime import date, timedelta

from tests.helpers import (
    add_assessment,
    create_action,
    create_hazard,
    create_report,
    hazard_with_initial_assessment,
    submit_evidence,
    verify_action,
)


def test_complete_safety_lifecycle(client, seed, login):
    technician = login("technician")
    officer = login("safety_officer")
    manager = login("safety_manager")

    report = create_report(client, technician, seed.departments["BASE"])
    hazard = create_hazard(
        client,
        officer,
        seed.departments["BASE"],
        title="FOD risk created from the lifecycle test report",
        description="Hazard created from the report to exercise the full SMS lifecycle.",
        category="fod",
        linked_report_ids=[report["id"]],
    )
    assert hazard["status"] == "open"
    assert hazard["linked_reports"][0]["id"] == report["id"]

    assessment = add_assessment(client, officer, hazard["id"], 4, 3)
    assert assessment["risk_score"] == 12
    assert assessment["risk_category"] == "medium"

    hazard_after_assessment = client.get(f"/api/hazards/{hazard['id']}", headers=manager).json()
    assert hazard_after_assessment["status"] == "under_assessment"
    assert hazard_after_assessment["initial_risk"]["risk_score"] == 12

    action = create_action(client, officer, hazard["id"], seed.users["technician"])
    assert action["status"] == "open"
    assert action["reference"].startswith("ACT-")

    in_progress_hazard = client.get(f"/api/hazards/{hazard['id']}", headers=manager).json()
    assert in_progress_hazard["status"] == "mitigation_in_progress"

    progress = client.post(
        f"/api/actions/{action['id']}/progress",
        headers=technician,
        json={"progress": 50, "note": "Half of the mitigation is complete."},
    )
    assert progress.status_code == 200
    assert progress.json()["progress"] == 50
    assert progress.json()["status"] == "in_progress"

    evidence = submit_evidence(client, technician, action["id"])
    assert evidence["status"] == "evidence_submitted"
    assert evidence["progress"] == 100

    # The technician has no verification permission.
    assert client.post(
        f"/api/actions/{action['id']}/verify",
        headers=technician,
        json={"decision": "verified", "verification_notes": "Self-verification attempt."},
    ).status_code == 403

    verified = verify_action(client, manager, action["id"])
    assert verified["status"] == "verified"
    assert verified["verified_by_id"] == seed.users["safety_manager"]

    # Closing the action must not reduce the documented risk by itself.
    after_verification = client.get(f"/api/hazards/{hazard['id']}", headers=manager).json()
    assert after_verification["status"] == "mitigation_verified"
    assert after_verification["initial_risk"]["risk_score"] == 12
    assert after_verification["residual_risk"] is None

    residual = add_assessment(client, manager, hazard["id"], 2, 3, "residual")
    assert residual["risk_score"] == 6
    assert residual["risk_category"] == "medium"

    hazard_after_residual = client.get(f"/api/hazards/{hazard['id']}", headers=manager).json()
    assert hazard_after_residual["status"] == "residual_assessed"
    assert hazard_after_residual["initial_risk"]["risk_score"] == 12
    assert hazard_after_residual["residual_risk"]["risk_score"] == 6

    acceptance = client.post(
        f"/api/hazards/{hazard['id']}/accept-risk",
        headers=manager,
        json={
            "justification": "Residual risk is tolerable after verified mitigation and will be monitored."
        },
    )
    assert acceptance.status_code == 200
    assert acceptance.json()["hazard_status"] == "risk_accepted"

    closed = client.post(
        f"/api/hazards/{hazard['id']}/close",
        headers=manager,
        json={"closure_notes": "All actions verified, residual risk accepted and controls monitored."},
    )
    assert closed.status_code == 200
    assert closed.json()["status"] == "closed"
    assert closed.json()["closed_at"] is not None

    report_detail = client.get(f"/api/reports/{report['id']}", headers=manager).json()
    assert [item["id"] for item in report_detail["linked_hazards"]] == [hazard["id"]]


def test_residual_assessment_requires_verified_actions(client, seed, login):
    officer = login("safety_officer")
    hazard = hazard_with_initial_assessment(client, officer, seed.departments["BASE"])
    create_action(client, officer, hazard["id"], seed.users["technician"])

    response = client.post(
        f"/api/hazards/{hazard['id']}/assessments?assessment_type=residual",
        headers=officer,
        json={
            "likelihood": 2,
            "severity": 2,
            "rationale": "Premature residual assessment should be rejected.",
        },
    )
    assert response.status_code == 409
    assert "verified" in response.json()["detail"].lower()


def test_action_requires_initial_assessment(client, seed, login):
    officer = login("safety_officer")
    hazard = create_hazard(client, officer, seed.departments["BASE"])

    response = client.post(
        "/api/actions",
        headers=officer,
        json={
            "hazard_id": hazard["id"],
            "title": "Premature mitigation action",
            "description": "This action must be rejected before an initial risk assessment.",
            "action_type": "mitigation",
            "owner_id": seed.users["technician"],
            "due_date": (date.today() + timedelta(days=5)).isoformat(),
        },
    )
    assert response.status_code == 409


def test_hazard_cannot_close_before_risk_acceptance(client, seed, login):
    officer = login("safety_officer")
    manager = login("safety_manager")
    hazard = hazard_with_initial_assessment(client, officer, seed.departments["BASE"])
    action = create_action(client, officer, hazard["id"], seed.users["technician"])
    submit_evidence(client, login("technician"), action["id"])
    verify_action(client, manager, action["id"])

    response = client.post(
        f"/api/hazards/{hazard['id']}/close",
        headers=manager,
        json={"closure_notes": "Attempting closure without risk acceptance."},
    )
    assert response.status_code == 409


def test_high_residual_risk_requires_accountable_manager(client, seed, login):
    officer = login("safety_officer")
    manager = login("safety_manager")
    admin = login("admin")

    hazard = hazard_with_initial_assessment(client, officer, seed.departments["BASE"], 5, 5)
    assert client.get(f"/api/hazards/{hazard['id']}", headers=manager).json()["initial_risk"]["risk_category"] == "high"

    action = create_action(client, officer, hazard["id"], seed.users["technician"])
    submit_evidence(client, login("technician"), action["id"])
    verify_action(client, manager, action["id"])
    residual = add_assessment(client, manager, hazard["id"], 4, 4, "residual")
    assert residual["risk_category"] == "high"

    denied = client.post(
        f"/api/hazards/{hazard['id']}/accept-risk",
        headers=manager,
        json={"justification": "Safety manager attempts to accept a high residual risk."},
    )
    assert denied.status_code == 403
    assert "Accountable Manager" in denied.json()["detail"]

    accepted = client.post(
        f"/api/hazards/{hazard['id']}/accept-risk",
        headers=admin,
        json={"justification": "Accountable Manager accepts high residual risk with monitoring."},
    )
    assert accepted.status_code == 200
    assert accepted.json()["hazard_status"] == "risk_accepted"


def test_action_owner_cannot_verify_own_action(client, seed, login):
    officer = login("safety_officer")
    manager = login("safety_manager")

    hazard = hazard_with_initial_assessment(client, officer, seed.departments["SAF"])
    action = create_action(
        client,
        officer,
        hazard["id"],
        seed.users["safety_officer"],
        title="Safety officer owned action for segregation test",
    )
    submit_evidence(client, officer, action["id"])

    denied = client.post(
        f"/api/actions/{action['id']}/verify",
        headers=officer,
        json={"decision": "verified", "verification_notes": "Owner attempting self verification."},
    )
    assert denied.status_code == 403
    assert "cannot verify their own" in denied.json()["detail"]

    verified = verify_action(client, manager, action["id"])
    assert verified["status"] == "verified"


def test_technicians_may_only_update_assigned_actions(client, seed, login):
    officer = login("safety_officer")
    hazard = hazard_with_initial_assessment(client, officer, seed.departments["BASE"])
    action = create_action(client, officer, hazard["id"], seed.users["technician"])

    denied = client.post(
        f"/api/actions/{action['id']}/progress",
        headers=login("technician2"),
        json={"progress": 25, "note": "Attempt by an unassigned technician."},
    )
    assert denied.status_code == 403

    allowed = client.post(
        f"/api/actions/{action['id']}/progress",
        headers=login("technician"),
        json={"progress": 25, "note": "Assigned technician updates progress."},
    )
    assert allowed.status_code == 200


def test_department_scoping_on_hazards(client, seed, login):
    officer = login("safety_officer")
    hazard = create_hazard(client, officer, seed.departments["BASE"])

    component_tech = login("component_tech")
    assert client.get(f"/api/hazards/{hazard['id']}", headers=component_tech).status_code == 403
    assert client.get("/api/hazards", headers=component_tech).json() == []


def test_hazard_update_and_report_link_guards(client, seed, login):
    officer = login("safety_officer")
    technician = login("technician")
    hazard = create_hazard(client, officer, seed.departments["BASE"])
    report = create_report(client, technician, seed.departments["BASE"])

    linked = client.post(
        f"/api/hazards/{hazard['id']}/link-report",
        headers=officer,
        json={"report_id": report["id"]},
    )
    assert linked.status_code == 200
    assert linked.json()["linked_reports"][0]["id"] == report["id"]

    duplicate = client.post(
        f"/api/hazards/{hazard['id']}/link-report",
        headers=officer,
        json={"report_id": report["id"]},
    )
    assert duplicate.status_code == 409

    updated = client.patch(
        f"/api/hazards/{hazard['id']}",
        headers=officer,
        json={"title": "Updated hazard title for workflow test"},
    )
    assert updated.status_code == 200
    assert updated.json()["title"] == "Updated hazard title for workflow test"

    # Technicians cannot update hazard records.
    assert client.patch(
        f"/api/hazards/{hazard['id']}",
        headers=technician,
        json={"title": "Technician cannot change this hazard"},
    ).status_code == 403
