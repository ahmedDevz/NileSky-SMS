from __future__ import annotations

from datetime import date, timedelta


def _create_spi(client, headers, owner_id, **overrides):
    payload = {
        "code": "SPI-T1",
        "name": "Test maintenance error rate",
        "definition": "Number of maintenance errors per one hundred completed work orders.",
        "formula": "(errors / work orders) x 100",
        "unit": "per 100 work orders",
        "data_source": "Test maintenance information system",
        "frequency": "monthly",
        "owner_id": owner_id,
        "target_value": 2.0,
        "direction": "lower_is_better",
    }
    payload.update(overrides)
    response = client.post("/api/assurance/spis", headers=headers, json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def _measure(client, headers, spi_id, period, value):
    response = client.post(
        f"/api/assurance/spis/{spi_id}/measurements",
        headers=headers,
        json={"period": period, "value": value, "notes": "Test measurement."},
    )
    return response


def test_spi_creation_measurement_and_target_status(client, seed, login):
    manager = login("safety_manager")
    spi = _create_spi(client, manager, seed.users["safety_manager"])
    assert spi["code"] == "SPI-T1"
    assert spi["target_status"] == "no_target"
    assert spi["measurements"] == []

    off_target = _measure(client, manager, spi["id"], "2026-01", 3.5)
    assert off_target.status_code == 201
    body = off_target.json()
    assert body["latest_value"] == 3.5
    assert body["latest_period"] == "2026-01"
    assert body["target_status"] == "off_target"

    on_target = _measure(client, manager, spi["id"], "2026-02", 1.75)
    assert on_target.status_code == 201
    body = on_target.json()
    assert body["latest_value"] == 1.75
    assert body["target_status"] == "on_target"
    assert len(body["measurements"]) == 2

    duplicate = _measure(client, manager, spi["id"], "2026-02", 1.5)
    assert duplicate.status_code == 409

    duplicate_code = client.post(
        "/api/assurance/spis",
        headers=manager,
        json={
            "code": "spi-t1",
            "name": "Duplicate code test",
            "definition": "This indicator reuses an existing code and must be rejected.",
            "formula": "count",
            "unit": "count",
            "data_source": "Test source",
            "frequency": "monthly",
            "owner_id": seed.users["safety_manager"],
            "target_value": 1,
            "direction": "lower_is_better",
        },
    )
    assert duplicate_code.status_code == 409

    listed = client.get("/api/assurance/spis", headers=login("technician"))
    assert listed.status_code == 200
    assert any(item["id"] == spi["id"] for item in listed.json())


def test_higher_is_better_spi_target(client, seed, login):
    manager = login("safety_manager")
    spi = _create_spi(
        client,
        manager,
        seed.users["training"],
        code="SPI-T2",
        name="Test safety training completion",
        definition="Percentage of required safety training records completed and valid.",
        formula="(valid records / required records) x 100",
        unit="%",
        data_source="Test training records",
        target_value=95,
        direction="higher_is_better",
    )
    response = _measure(client, manager, spi["id"], "2026-Q1", 96)
    assert response.status_code == 201
    assert response.json()["target_status"] == "on_target"

    below = _measure(client, manager, spi["id"], "2026-Q2", 90)
    assert below.status_code == 201
    assert below.json()["target_status"] == "off_target"


def test_spi_management_requires_permission(client, seed, login):
    response = client.post(
        "/api/assurance/spis",
        headers=login("technician"),
        json={
            "code": "SPI-DENIED",
            "name": "Unauthorised indicator",
            "definition": "A technician must not be able to create an indicator.",
            "formula": "count",
            "unit": "count",
            "data_source": "Test",
            "frequency": "monthly",
            "owner_id": seed.users["technician"],
            "target_value": None,
            "direction": "lower_is_better",
        },
    )
    assert response.status_code == 403


def test_audit_creation_and_management_permissions(client, seed, login):
    manager = login("safety_manager")
    auditor = login("auditor")
    technician = login("technician")

    response = client.post(
        "/api/assurance/audits",
        headers=manager,
        json={
            "title": "Test planned compliance audit",
            "scope": "Review sample maintenance records for documentation completeness.",
            "scheduled_date": (date.today() + timedelta(days=14)).isoformat(),
            "auditor_id": seed.users["auditor"],
        },
    )
    assert response.status_code == 201
    audit = response.json()
    assert audit["reference"].startswith("AUD-")
    assert audit["status"] == "planned"
    assert audit["auditor_name"]

    # Auditors hold audit:manage and may plan audits.
    auditor_audit = client.post(
        "/api/assurance/audits",
        headers=auditor,
        json={
            "title": "Auditor planned compliance audit",
            "scope": "Auditor-created audit scope with sufficient descriptive detail.",
            "scheduled_date": date.today().isoformat(),
            "auditor_id": seed.users["auditor"],
        },
    )
    assert auditor_audit.status_code == 201

    # Technicians do not hold audit:manage.
    denied = client.post(
        "/api/assurance/audits",
        headers=technician,
        json={
            "title": "Technician audit attempt",
            "scope": "This request should be rejected by the permission layer.",
            "scheduled_date": date.today().isoformat(),
            "auditor_id": seed.users["auditor"],
        },
    )
    assert denied.status_code == 403

    listed = client.get("/api/assurance/audits", headers=technician)
    assert listed.status_code == 200
    assert any(item["id"] == audit["id"] for item in listed.json())
