from __future__ import annotations

from datetime import date, timedelta


def test_bulletin_draft_is_not_visible_to_employees_until_published(client, seed, login):
    manager = login("safety_manager")
    technician = login("technician")

    created = client.post(
        "/api/promotion/bulletins",
        headers=manager,
        json={
            "title": "Test safety alert about tool control",
            "summary": "A draft alert used to verify publication visibility.",
            "content": "This draft content must remain hidden from employees until it is published.",
            "category": "safety_alert",
            "publish": False,
        },
    )
    assert created.status_code == 201
    bulletin = created.json()
    assert bulletin["status"] == "draft"

    assert client.get("/api/promotion/bulletins", headers=technician).json() == []

    published = client.post(f"/api/promotion/bulletins/{bulletin['id']}/publish", headers=manager)
    assert published.status_code == 200
    assert published.json()["status"] == "published"
    assert published.json()["published_at"] is not None

    visible = client.get("/api/promotion/bulletins", headers=technician).json()
    assert [item["id"] for item in visible] == [bulletin["id"]]

    duplicate_publish = client.post(f"/api/promotion/bulletins/{bulletin['id']}/publish", headers=manager)
    assert duplicate_publish.status_code == 409


def test_promotion_management_requires_permission(client):
    denied = client.post(
        "/api/promotion/bulletins",
        headers={},
        json={
            "title": "Unauthenticated bulletin",
            "summary": "This should require authentication.",
            "content": "This content should never be created.",
            "category": "bulletin",
            "publish": True,
        },
    )
    assert denied.status_code == 401


def test_campaign_lifecycle_and_date_validation(client, seed, login):
    manager = login("safety_manager")
    technician = login("technician")

    created = client.post(
        "/api/promotion/campaigns",
        headers=manager,
        json={
            "title": "Test FOD awareness campaign",
            "description": "A test campaign covering FOD prevention and reporting.",
            "start_date": date.today().isoformat(),
            "end_date": (date.today() + timedelta(days=14)).isoformat(),
            "owner_id": seed.users["safety_manager"],
            "status": "planned",
        },
    )
    assert created.status_code == 201
    campaign = created.json()

    active = client.patch(
        f"/api/promotion/campaigns/{campaign['id']}/status",
        headers=manager,
        json={"status": "active"},
    )
    assert active.status_code == 200
    assert active.json()["status"] == "active"

    invalid = client.post(
        "/api/promotion/campaigns",
        headers=manager,
        json={
            "title": "Invalid date order campaign",
            "description": "The end date precedes the start date in this test.",
            "start_date": date.today().isoformat(),
            "end_date": (date.today() - timedelta(days=1)).isoformat(),
            "owner_id": seed.users["safety_manager"],
            "status": "planned",
        },
    )
    assert invalid.status_code == 422

    denied = client.post(
        "/api/promotion/campaigns",
        headers=technician,
        json={
            "title": "Technician campaign attempt",
            "description": "A technician must not create a safety campaign.",
            "start_date": date.today().isoformat(),
            "end_date": (date.today() + timedelta(days=1)).isoformat(),
            "owner_id": seed.users["technician"],
            "status": "planned",
        },
    )
    assert denied.status_code == 403


def test_training_records_are_scoped_and_managers_see_all(client, seed, login):
    manager = login("safety_manager")
    technician = login("technician")
    technician2 = login("technician2")

    created = client.post(
        "/api/promotion/training",
        headers=manager,
        json={
            "user_id": seed.users["technician"],
            "course_name": "Test FOD prevention course",
            "provider": "NileSky Training Centre",
            "completed_at": date.today().isoformat(),
            "expiry_date": (date.today() + timedelta(days=365)).isoformat(),
            "notes": "Test training record.",
        },
    )
    assert created.status_code == 201
    record = created.json()
    assert record["user_name"]

    own = client.get("/api/promotion/training", headers=technician).json()
    assert [item["id"] for item in own] == [record["id"]]

    other = client.get("/api/promotion/training", headers=technician2).json()
    assert other == []

    all_records = client.get("/api/promotion/training", headers=manager).json()
    assert [item["id"] for item in all_records] == [record["id"]]

    assert client.post(
        "/api/promotion/training",
        headers=technician,
        json={"user_id": seed.users["technician"], "course_name": "Unauthorised record"},
    ).status_code == 403
