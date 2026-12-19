# API Reference

Base URL in the Compose stack: **`http://localhost:8081/api`** through Nginx, or **`http://localhost:8000/api`** directly.

Interactive documentation: `http://localhost:8000/docs` (Swagger UI) and `http://localhost:8000/openapi.json`.

---

## 1. Conventions

- Request and response bodies are JSON (`Content-Type: application/json`).
- Authenticated endpoints require `Authorization: Bearer <access_token>`.
- Timestamps are ISO 8601 with timezone information; dates are `YYYY-MM-DD`.
- Permission names refer to the catalogue in [RBAC-MATRIX.md](RBAC-MATRIX.md).
- “Auth” means any active authenticated user, subject to record-level scoping.
- Errors use `{"detail": "message"}` with `400`, `401`, `403`, `404`, `409`, or `422`.
- List endpoints accept a capped `limit` (typically 100, maximum 200; audit log 500).

### Login

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "safety.manager@nilesky.demo",
  "password": "<configured locally; do not publish>"
}
```

Response `200`:

```json
{
  "access_token": "<jwt>",
  "token_type": "bearer",
  "user": {
    "id": 2,
    "email": "safety.manager@nilesky.demo",
    "full_name": "Nour Hassan",
    "role": "safety_manager",
    "role_label": "Safety Manager",
    "department_id": 1,
    "department_name": "Safety & Quality",
    "is_active": true,
    "is_demo": true,
    "permissions": ["action:create", "..."]
  }
}
```

Invalid credentials: `401 Incorrect email or password`. Inactive account: `403 This account is inactive`.

### Current user

```http
GET /api/auth/me
Authorization: Bearer <token>
```

Returns the same user object with effective permissions.

---

## 2. Organization and dashboard

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/api/users/assignable` | `user:read` | Active users for owner/auditor selectors |
| GET | `/api/departments` | Auth | All departments |
| GET | `/api/locations` | Auth | All locations |
| GET | `/api/dashboard/summary` | Auth | KPIs, trend, risk distribution, SPI summary, recent activity |

Dashboard response shape (abridged):

```json
{
  "data_mode": "demo",
  "is_demo_data_present": true,
  "kpis": {
    "total_reports": 8,
    "pending_report_reviews": 2,
    "open_hazards": 4,
    "high_risk_hazards": 1,
    "pending_actions": 4,
    "overdue_actions": 1
  },
  "reports_trend": [{ "month": "2026-07", "label": "Jul 2026", "count": 1 }],
  "risk_distribution": [{ "category": "low", "count": 1 }],
  "spi_summary": { "total": 6, "on_target": 5, "off_target": 1, "indicators": [] },
  "recent_activities": []
}
```

Numbers are computed from database records and the caller’s scope/confidentiality.

---

## 3. Safety reporting

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/api/reports` | Auth | Filters: `status`, `category`, `q`, `mine`, `limit` |
| POST | `/api/reports` | `report:create` | Create a report |
| GET | `/api/reports/{report_id}` | Auth | Confidential/scope checks apply |
| POST | `/api/reports/{report_id}/start-review` | `report:review` | `submitted → under_review` |
| POST | `/api/reports/{report_id}/review` | `report:review` | Classify or close |

### Create report

```json
{
  "title": "Loose fastener found near engine stand",
  "description": "A loose fastener was found on the floor beside the engine stand during the end-of-shift inspection.",
  "category": "fod",
  "department_id": 2,
  "location_id": 1,
  "is_confidential": false
}
```

`title` 5–200 chars; `description` at least 20; `category` one of the report categories. Scoped users may only use their own `department_id`.

### Review report

```json
{
  "disposition": "hazard_indication",
  "review_notes": "The finding indicates a loose-item control weakness and should be assessed as a hazard."
}
```

`disposition` is `hazard_indication`, `safety_concern`, or `not_safety_related`. Notes are at least 5 characters.

---

## 4. Hazards

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/api/hazards` | Auth | Filters: `status`, `category`, `q`, `limit`; department scoped |
| POST | `/api/hazards` | `hazard:create` | Create, optionally linking reports |
| GET | `/api/hazards/{hazard_id}` | Auth | Detail with linked reports and acceptances |
| PATCH | `/api/hazards/{hazard_id}` | `hazard:update` | Not allowed when closed |
| POST | `/api/hazards/{hazard_id}/link-report` | `hazard:update` | Body `{ "report_id": 1 }` |
| POST | `/api/hazards/{hazard_id}/close` | `hazard:close` | Requires `risk_accepted` and closure criteria |

### Create hazard

```json
{
  "title": "Loose objects left in the hangar bay",
  "description": "Loose items can be left after maintenance tasks, creating a FOD ingestion risk during aircraft movement.",
  "category": "fod",
  "department_id": 2,
  "location_id": 1,
  "linked_report_ids": [1, 4]
}
```

### Close hazard

```json
{
  "closure_notes": "Residual risk accepted, all actions verified, and effectiveness confirmed during follow-up inspections."
}
```

---

## 5. Risk

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/api/risk/criteria` | Auth | Scales, thresholds, and every matrix cell |
| GET | `/api/hazards/{hazard_id}/assessments` | Auth | Newest first |
| POST | `/api/hazards/{hazard_id}/assessments?assessment_type=initial` | `risk:assess` | Initial assessment |
| POST | `/api/hazards/{hazard_id}/assessments?assessment_type=residual` | `risk:assess` | Residual assessment after mitigation |
| POST | `/api/hazards/{hazard_id}/accept-risk` | `risk:accept` | High residual: AM only |

### Assessment

```json
{
  "likelihood": 4,
  "severity": 3,
  "rationale": "Loose items have been found repeatedly, and the hangar remains active during aircraft movement.",
  "assessment_date": "2026-12-10"
}
```

Response includes the computed `risk_score` (12) and `risk_category` (`medium`).

### Accept residual risk

```json
{
  "justification": "Residual risk is medium and controlled by verified handover checks, additional receptacles, and periodic audit."
}
```

High residual acceptance by a non-AM returns `403`.

---

## 6. Safety actions

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/api/actions` | Auth | Filters: `hazard_id`, `status`, `mine`, `overdue`, `limit` |
| POST | `/api/actions` | `action:create` | Must link a hazard or finding |
| GET | `/api/actions/{action_id}` | Auth | Scoped |
| PATCH | `/api/actions/{action_id}` | `action:update` | Title, description, owner, due date |
| POST | `/api/actions/{action_id}/progress` | `action:update` | Progress 0–100 |
| POST | `/api/actions/{action_id}/evidence` | `action:update` | Sets 100% and `evidence_submitted` |
| POST | `/api/actions/{action_id}/verify` | `action:verify` | Verify/reject evidence |

### Create action

```json
{
  "hazard_id": 1,
  "audit_finding_id": null,
  "title": "Reinforce FOD checks at shift handover",
  "description": "Add a documented loose-item and tool reconciliation check with supervisor sign-off.",
  "action_type": "mitigation",
  "owner_id": 8,
  "due_date": "2027-01-15"
}
```

Hazard-linked actions require an initial assessment and cannot be created after acceptance/closure.

### Progress / evidence / verification

```json
{ "progress": 60, "note": "Checklist drafted and briefed to the base team." }
```

```json
{
  "evidence_summary": "Checklist issued as Base Maintenance Form BM-17 and observed during two shifts.",
  "evidence_reference": "BM-17 rev 2"
}
```

```json
{
  "decision": "verified",
  "verification_notes": "Checklist records sampled and handover observed; implementation is effective."
}
```

`decision` is `verified` or `rejected`. The owner cannot verify their own action.

---

## 7. Management of change

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/api/changes` | `moc:read` | Department scoped |
| POST | `/api/changes` | `moc:create` | Creates a draft |
| GET | `/api/changes/{change_id}` | `moc:read` | Detail with linked hazards |
| PATCH | `/api/changes/{change_id}` | `moc:create` | Draft only |
| POST | `/api/changes/{change_id}/link-hazard` | `moc:create` | Body `{ "hazard_id": 1 }`; draft/submitted only |
| POST | `/api/changes/{change_id}/submit` | `moc:create` | `draft → submitted` |
| POST | `/api/changes/{change_id}/start-review` | `moc:authorize` | `submitted → under_review` |
| POST | `/api/changes/{change_id}/authorize` | `moc:authorize` | Approved/rejected; assessment gate |
| POST | `/api/changes/{change_id}/implement` | `moc:implement` | `authorized → implemented` |
| POST | `/api/changes/{change_id}/post-review` | `moc:implement` | `implemented → post_review_completed` |

### Create change

```json
{
  "title": "Revise tool calibration recall process",
  "description": "Replace the manual monthly recall list with a weekly reconciliation and a named tool-control focal point.",
  "change_type": "procedure",
  "affected_areas": "Base Maintenance tool crib, stores, and calibration supplier interface",
  "safety_impact": "Reduces the likelihood of expired calibrated tools being used; requires familiarization for tool-crib staff.",
  "department_id": 2,
  "linked_hazard_ids": [2]
}
```

### Authorize

```json
{
  "decision": "approved",
  "authorization_notes": "Linked hazard has an initial assessment and the implementation plan is acceptable."
}
```

### Implement / post-review

```json
{ "implementation_notes": "New checklist and weekly reconciliation introduced; staff briefed." }
```

```json
{
  "post_review_notes": "Six weeks of records reviewed; reconciliation completed weekly with no overdue tools found.",
  "post_review_date": "2026-12-10"
}
```

---

## 8. Safety assurance

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/api/assurance/spis` | Auth | All indicators with measurements |
| POST | `/api/assurance/spis` | `assurance:manage` | Unique code |
| POST | `/api/assurance/spis/{spi_id}/measurements` | `assurance:manage` | Unique period |
| GET | `/api/assurance/audits` | Auth | Audits with findings |
| POST | `/api/assurance/audits` | `audit:manage` | Creates `planned` audit |
| PATCH | `/api/assurance/audits/{audit_id}` | `audit:manage` | Update status/summary |
| POST | `/api/assurance/audits/{audit_id}/findings` | `audit:manage` | Add finding |
| PATCH | `/api/assurance/findings/{finding_id}` | `audit:manage` | Open/close finding |

### SPI

```json
{
  "code": "SPI-07",
  "name": "Safety Report Closure Time",
  "definition": "Average calendar days from report submission to review completion.",
  "formula": "Sum of review days / reviewed reports",
  "unit": "days",
  "data_source": "NileSky SMS report register",
  "frequency": "monthly",
  "owner_id": 2,
  "target_value": 7,
  "direction": "lower_is_better"
}
```

```json
{ "period": "2026-12", "value": 5.4, "notes": "December measurement." }
```

Period pattern: `YYYY-MM` or `YYYY-Q1`…`YYYY-Q4`.

### Audit

```json
{
  "title": "Internal audit of FOD controls",
  "scope": "Hangar housekeeping, receptacles, tool-crib exit checks, and shift handover records.",
  "scheduled_date": "2027-02-10",
  "auditor_id": 11
}
```

```json
{ "status": "completed", "summary": "Controls sampled were effective; one observation recorded.", "completed_date": "2026-12-10" }
```

### Finding

```json
{ "description": "Two FOD receptacles were overfull at the end of the late shift.", "severity": "medium" }
```

```json
{ "status": "closed" }
```

Closing a finding with a linked corrective action requires that action to be verified.

---

## 9. Safety promotion

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/api/promotion/bulletins` | Auth | Non-managers see published only |
| POST | `/api/promotion/bulletins` | `promotion:manage` | `publish` controls initial status |
| POST | `/api/promotion/bulletins/{bulletin_id}/publish` | `promotion:manage` | Draft → published |
| GET | `/api/promotion/campaigns` | Auth | All campaigns |
| POST | `/api/promotion/campaigns` | `promotion:manage` | End date cannot precede start |
| PATCH | `/api/promotion/campaigns/{campaign_id}/status` | `promotion:manage` | `planned`/`active`/`completed` |
| GET | `/api/promotion/training` | Auth | Non-managers see own records |
| POST | `/api/promotion/training` | `promotion:manage` | Create record |
| PATCH | `/api/promotion/training/{training_id}` | `promotion:manage` | Update dates/notes |

### Bulletin

```json
{
  "title": "FOD prevention: check every bay before every shift",
  "summary": "A reminder of the shared responsibility to remove loose items before aircraft movement.",
  "content": "Before every shift and before every aircraft movement, inspect the bay, tool-crib exit, and maintenance stands.",
  "category": "safety_alert",
  "publish": true
}
```

### Campaign

```json
{
  "title": "Zero FOD week",
  "description": "Daily bay inspections, toolbox talks, and FOD reporting targets for one week.",
  "start_date": "2026-12-14",
  "end_date": "2026-12-20",
  "owner_id": 2,
  "status": "planned"
}
```

### Training

```json
{
  "user_id": 8,
  "course_name": "FOD Prevention",
  "provider": "NileSky Training Centre (fictional)",
  "completed_at": "2026-12-01",
  "expiry_date": "2027-12-01",
  "notes": "Refresher completed."
}
```

---

## 10. Administration

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/api/admin/users` | `user:manage` | All users |
| POST | `/api/admin/users` | `user:manage` | Create user |
| PATCH | `/api/admin/users/{user_id}` | `user:manage` | Update role/department/status/password |
| POST | `/api/admin/departments` | `department:manage` | Unique code/name |
| POST | `/api/admin/locations` | `department:manage` | Unique code/name |
| GET | `/api/admin/settings` | `user:manage` | Data mode and counts |
| POST | `/api/admin/demo-data` | `user:manage` | Only when zero operational records |

### Create user

```json
{
  "email": "new.technician@nilesky.example",
  "full_name": "New Technician",
  "password": "Temporary#2026",
  "role": "technician",
  "department_id": 2
}
```

`email` must be a valid address; `password` 8–128 characters. Self-deactivation and self-role-change are blocked.

### Update user

```json
{
  "role": "safety_officer",
  "department_id": 1,
  "is_active": true,
  "password": "Replacement#2026"
}
```

### Department / location

```json
{ "code": "QA", "name": "Quality Assurance", "description": "Quality monitoring." }
```

```json
{ "code": "HGR2", "name": "Secondary Hangar", "location_type": "hangar", "description": "Overflow hangar." }
```

### Settings response

On a freshly seeded demo database:

```json
{
  "data_mode": "demo",
  "operational_records": 43,
  "demo_records": 43,
  "demo_available": false,
  "demo_users": 11,
  "counts": {
    "reports": 7,
    "hazards": 5,
    "actions": 6,
    "change_requests": 3,
    "spis": 6,
    "audits": 3,
    "bulletins": 3,
    "campaigns": 2,
    "training_records": 8
  }
}
```

`POST /api/admin/demo-data` returns `409` when operational records exist and explicitly states that no data was deleted or modified.

---

## 11. Audit trail

| Method | Path | Permission | Notes |
| --- | --- | --- | --- |
| GET | `/api/audit-log` | `auditlog:read` | Filters: `entity_type`, `entity_id`, `action`, `limit` |

Example:

```http
GET /api/audit-log?entity_type=hazard&entity_id=1&limit=50
Authorization: Bearer <token>
```

Response:

```json
[
  {
    "id": 42,
    "actor_id": 2,
    "actor_name": "Nour Hassan",
    "action": "risk.accepted",
    "entity_type": "hazard",
    "entity_id": "1",
    "summary": "Residual risk (medium, score 6) accepted for HAZ-2026-0001",
    "details": { "assessment_id": 12, "risk_category": "medium" },
    "created_at": "2026-12-10T09:15:00Z"
  }
]
```

---

## 12. Health

```http
GET /api/health
```

```json
{ "status": "ok", "app": "NileSky SMS", "environment": "development" }
```

The endpoint executes `SELECT 1` against PostgreSQL.
