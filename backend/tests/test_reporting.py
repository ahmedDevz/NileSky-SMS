from __future__ import annotations

from tests.helpers import create_hazard, create_report


def test_report_creation_and_list_visibility(client, seed, login):
    technician = login("technician")
    safety_manager = login("safety_manager")

    report = create_report(client, technician, seed.departments["BASE"])
    assert report["reference"].startswith("RPT-")
    assert report["status"] == "submitted"
    assert report["reporter_id"] == seed.users["technician"]
    assert report["department_id"] == seed.departments["BASE"]

    own = client.get("/api/reports", headers=technician).json()
    assert [item["id"] for item in own] == [report["id"]]

    all_reports = client.get("/api/reports", headers=safety_manager).json()
    assert [item["id"] for item in all_reports] == [report["id"]]

    # A technician in another department only sees their own submissions.
    other_technician = client.get("/api/reports", headers=login("component_tech")).json()
    assert other_technician == []
    assert client.get(f"/api/reports/{report['id']}", headers=login("component_tech")).status_code == 403

    # A department-scoped reader may view the report from the same department.
    assert client.get(f"/api/reports/{report['id']}", headers=login("maintenance_manager")).status_code == 200


def test_confidential_report_protection(client, seed, login):
    technician = login("technician")
    report = create_report(
        client,
        technician,
        seed.departments["BASE"],
        title="Confidential test report about a tool control weakness",
        is_confidential=True,
    )

    # The reporter can always read their own confidential submission.
    assert client.get(f"/api/reports/{report['id']}", headers=technician).status_code == 200

    # A department reader without report:confidential is still blocked.
    maintenance_manager = login("maintenance_manager")
    assert client.get(f"/api/reports/{report['id']}", headers=maintenance_manager).status_code == 403

    # Safety roles with explicit confidential access may read it.
    assert client.get(f"/api/reports/{report['id']}", headers=login("safety_officer")).status_code == 200
    assert client.get(f"/api/reports/{report['id']}", headers=login("safety_manager")).status_code == 200

    # Unrelated technicians cannot see it in a list or by direct access.
    other_technician = login("technician2")
    assert client.get(f"/api/reports/{report['id']}", headers=other_technician).status_code == 403
    assert client.get("/api/reports", headers=other_technician).json() == []


def test_confidential_report_is_redacted_in_linked_hazard(client, seed, login):
    technician = login("technician")
    officer = login("safety_officer")
    report = create_report(
        client,
        technician,
        seed.departments["BASE"],
        title="Confidential linked report about calibration",
        is_confidential=True,
    )
    hazard = create_hazard(
        client,
        officer,
        seed.departments["BASE"],
        linked_report_ids=[report["id"]],
    )

    detail = client.get(f"/api/hazards/{hazard['id']}", headers=login("maintenance_manager"))
    assert detail.status_code == 200
    assert detail.json()["linked_reports"][0]["title"] == "Confidential report"
    assert detail.json()["linked_reports"][0]["reporter_name"] == "Protected"

    officer_detail = client.get(f"/api/hazards/{hazard['id']}", headers=officer)
    assert officer_detail.status_code == 200
    assert officer_detail.json()["linked_reports"][0]["title"] == report["title"]


def test_report_review_workflow_and_invalid_transitions(client, seed, login):
    technician = login("technician")
    officer = login("safety_officer")

    report = create_report(client, technician, seed.departments["BASE"])

    # Submitters cannot review their own report.
    assert client.post(f"/api/reports/{report['id']}/start-review", headers=technician).status_code == 403

    started = client.post(f"/api/reports/{report['id']}/start-review", headers=officer)
    assert started.status_code == 200
    assert started.json()["status"] == "under_review"
    assert started.json()["reviewer_id"] == seed.users["safety_officer"]

    # Starting review twice is an invalid transition.
    assert client.post(f"/api/reports/{report['id']}/start-review", headers=officer).status_code == 409

    reviewed = client.post(
        f"/api/reports/{report['id']}/review",
        headers=officer,
        json={
            "disposition": "hazard_indication",
            "review_notes": "Accepted as a hazard indication for further assessment.",
        },
    )
    assert reviewed.status_code == 200
    assert reviewed.json()["status"] == "classified"
    assert reviewed.json()["disposition"] == "hazard_indication"
    assert reviewed.json()["reviewed_at"] is not None

    # A reviewed report cannot be reviewed again.
    again = client.post(
        f"/api/reports/{report['id']}/review",
        headers=officer,
        json={"disposition": "safety_concern", "review_notes": "Attempting a second review."},
    )
    assert again.status_code == 409


def test_not_safety_related_review_closes_report(client, seed, login):
    technician = login("technician")
    officer = login("safety_officer")
    report = create_report(
        client,
        technician,
        seed.departments["BASE"],
        title="Report that will be assessed as not safety related",
    )

    response = client.post(
        f"/api/reports/{report['id']}/review",
        headers=officer,
        json={
            "disposition": "not_safety_related",
            "review_notes": "Reviewed and determined not to be safety related.",
        },
    )
    assert response.status_code == 200
    assert response.json()["status"] == "closed"
    assert response.json()["disposition"] == "not_safety_related"
