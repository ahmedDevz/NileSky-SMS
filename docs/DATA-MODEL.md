# Data Model

## 1. Overview

The schema is created by a single Alembic revision (`eb3fa84c936f_initial_schema.py`) and follows the modules of the SMS. Operational tables carry:

- an integer surrogate primary key,
- human-readable `reference` values where the record is user-facing,
- `created_at` / `updated_at` timestamps (timezone-aware),
- `is_demo` flags on demonstration data,
- foreign keys with `ON DELETE CASCADE` where child records cannot outlive the parent.

The system does not expose delete endpoints, so cascades exist for database integrity rather than routine use.

### Relationship map

```
departments 1 ─────< users
     │                 │
     │                 ├────< safety_reports (reporter / reviewer)
     │                 ├────< hazards (created_by / closed_by)
     │                 ├────< risk_assessments (assessor)
     │                 ├────< risk_acceptances (accepted_by)
     │                 ├────< safety_actions (owner / created_by / verified_by)
     │                 ├────< change_requests (requested_by / authorized_by)
     │                 ├────< spis (owner)
     │                 ├────< audits (auditor)
     │                 ├────< training_records (user / created_by)
     │                 └────< audit_log (actor)
     │
     ├────< safety_reports
     ├────< hazards
     └────< change_requests

hazards 1 ─────< risk_assessments 1 ─────< risk_acceptances
    │                    │
    │                    └── acceptance references the assessed residual
    ├────< safety_actions
    ├────< report_hazard_links >──── safety_reports
    └────< change_hazard_links >──── change_requests

audits 1 ─────< audit_findings 1 ───── 0..1 safety_actions (corrective action)

spis 1 ─────< spi_measurements
```

---

## 2. Organization and access

### `departments`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `code` | varchar(20) | Unique, indexed |
| `name` | varchar(120) | Unique |
| `description` | text | Nullable |
| `is_demo` | boolean | Default false |
| `created_at` | timestamptz | Default now |

Seeded departments: `SAF` Safety & Quality, `BASE` Base Maintenance, `LINE` Line Maintenance, `COMP` Component Maintenance, `COMPL` Compliance, `TRNG` Training, `EXEC` Executive Office.

### `locations`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `code` | varchar(20) | Unique |
| `name` | varchar(120) | Unique |
| `location_type` | varchar(40) | For example `hangar`, `line_station`, `component_shop` |
| `description` | text | Nullable |
| `is_demo` | boolean | Default false |
| `created_at` | timestamptz | Default now |

Seeded locations: `HGR` Main Maintenance Hangar, `LINE` Airport Line Maintenance Station, `CSH` Component Maintenance Shop.

### `users`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `email` | varchar(255) | Unique, indexed, stored lowercase by the admin API |
| `full_name` | varchar(150) | Required |
| `hashed_password` | varchar(255) | Argon2 hash |
| `role` | varchar(40) | Indexed; one of the nine roles |
| `department_id` | integer | FK → `departments.id`, nullable |
| `is_active` | boolean | Default true; inactive users cannot authenticate |
| `is_demo` | boolean | Default false |
| `created_at` | timestamptz | Default now |
| `updated_at` | timestamptz | Updated on change |

### `app_settings`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `key` | varchar(80) | Primary key |
| `value` | varchar(500) | Required |
| `updated_at` | timestamptz | Updated on change |

Used for `data_mode` (`demo` or `clean`).

---

## 3. Safety reporting

### `safety_reports`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `reference` | varchar(30) | Unique, indexed, `RPT-YYYY-NNNN` |
| `title` | varchar(200) | Required |
| `description` | text | Required |
| `category` | varchar(40) | Indexed report category |
| `department_id` | integer | FK → departments, indexed |
| `location_id` | integer | FK → locations, nullable |
| `is_confidential` | boolean | Default false |
| `reporter_id` | integer | FK → users, indexed |
| `status` | varchar(30) | Indexed; default `submitted` |
| `disposition` | varchar(40) | Nullable until review |
| `reviewer_id` | integer | FK → users, nullable |
| `review_notes` | text | Nullable |
| `reviewed_at` | timestamptz | Nullable |
| `created_at` | timestamptz | Indexed |
| `updated_at` | timestamptz | Updated on change |
| `is_demo` | boolean | Default false |

### `report_hazard_links`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `report_id` | integer | FK → safety_reports, `ON DELETE CASCADE`, part of composite PK |
| `hazard_id` | integer | FK → hazards, `ON DELETE CASCADE`, part of composite PK, indexed |
| `linked_by_id` | integer | FK → users, nullable |
| `linked_at` | timestamptz | Default now |

A report may link to zero, one, or many hazards; a hazard may have many linked reports.

---

## 4. Hazards and risk

### `hazards`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `reference` | varchar(30) | Unique, indexed, `HAZ-YYYY-NNNN` |
| `title` | varchar(200) | Required |
| `description` | text | Required |
| `category` | varchar(40) | Indexed hazard category |
| `department_id` | integer | FK → departments, indexed |
| `location_id` | integer | FK → locations, nullable |
| `status` | varchar(40) | Indexed; default `open` |
| `created_by_id` | integer | FK → users |
| `closed_by_id` | integer | FK → users, nullable |
| `closed_at` | timestamptz | Nullable |
| `closure_notes` | text | Nullable |
| `created_at` | timestamptz | Indexed |
| `updated_at` | timestamptz | Updated on change |
| `is_demo` | boolean | Default false |

### `risk_assessments`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `hazard_id` | integer | FK → hazards, `ON DELETE CASCADE`, indexed |
| `assessment_type` | varchar(20) | Indexed; `initial` or `residual` |
| `likelihood` | integer | Check 1–5 (`ck_risk_likelihood_range`) |
| `severity` | integer | Check 1–5 (`ck_risk_severity_range`) |
| `risk_score` | integer | `likelihood * severity`, indexed |
| `risk_category` | varchar(20) | `low`, `medium`, `high` |
| `assessor_id` | integer | FK → users |
| `assessment_date` | date | Required |
| `rationale` | text | Required, minimum length enforced by schema |
| `created_at` | timestamptz | Default now |
| `is_demo` | boolean | Default false |

Assessments are append-only through the API; the latest initial/residual assessment is derived by highest `id`.

### `risk_acceptances`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `hazard_id` | integer | FK → hazards, `ON DELETE CASCADE`, indexed |
| `assessment_id` | integer | FK → risk_assessments; the residual assessment accepted |
| `accepted_by_id` | integer | FK → users |
| `justification` | text | Required, minimum length enforced by schema |
| `accepted_at` | timestamptz | Default now |
| `is_demo` | boolean | Default false |

---

## 5. Safety actions

### `safety_actions`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `reference` | varchar(30) | Unique, indexed, `ACT-YYYY-NNNN` |
| `hazard_id` | integer | FK → hazards, nullable, indexed |
| `audit_finding_id` | integer | FK → audit_findings, nullable |
| `title` | varchar(200) | Required |
| `description` | text | Required |
| `action_type` | varchar(30) | Default `mitigation`; `mitigation`, `corrective`, `preventive` |
| `owner_id` | integer | FK → users, indexed |
| `due_date` | date | Indexed |
| `status` | varchar(30) | Indexed; default `open` |
| `progress` | integer | Check 0–100 (`ck_action_progress_range`) |
| `evidence_summary` | text | Nullable |
| `evidence_reference` | varchar(500) | Nullable; external reference string |
| `created_by_id` | integer | FK → users |
| `verified_by_id` | integer | FK → users, nullable |
| `verified_at` | timestamptz | Nullable |
| `verification_notes` | text | Nullable |
| `completed_at` | timestamptz | Nullable |
| `created_at` | timestamptz | Indexed |
| `updated_at` | timestamptz | Updated on change |
| `is_demo` | boolean | Default false |

An action must be linked to a hazard or an audit finding (application rule). `is_overdue` is computed: due date before today and status not `verified`/`cancelled`.

---

## 6. Management of change

### `change_requests`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `reference` | varchar(30) | Unique, indexed, `MOC-YYYY-NNNN` |
| `title` | varchar(200) | Required |
| `description` | text | Required |
| `change_type` | varchar(30) | `process`, `equipment`, `facility`, `organization`, `software`, `procedure`, `other` |
| `affected_areas` | text | Required |
| `safety_impact` | text | Required |
| `requested_by_id` | integer | FK → users |
| `department_id` | integer | FK → departments, indexed |
| `status` | varchar(30) | Indexed; default `draft` |
| `authorized_by_id` | integer | FK → users, nullable |
| `authorization_notes` | text | Nullable |
| `authorized_at` | timestamptz | Nullable |
| `implementation_notes` | text | Nullable |
| `implemented_at` | timestamptz | Nullable |
| `post_review_notes` | text | Nullable |
| `post_review_date` | date | Nullable |
| `created_at` | timestamptz | Indexed |
| `updated_at` | timestamptz | Updated on change |
| `is_demo` | boolean | Default false |

### `change_hazard_links`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `change_id` | integer | FK → change_requests, `ON DELETE CASCADE`, part of composite PK |
| `hazard_id` | integer | FK → hazards, `ON DELETE CASCADE`, part of composite PK |
| `linked_by_id` | integer | FK → users, nullable |
| `linked_at` | timestamptz | Default now |

---

## 7. Safety assurance

### `safety_performance_indicators`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `code` | varchar(30) | Unique, indexed |
| `name` | varchar(200) | Required |
| `definition` | text | Required |
| `formula` | text | Required |
| `unit` | varchar(50) | Required |
| `data_source` | varchar(200) | Required |
| `frequency` | varchar(20) | `monthly`, `quarterly`, `annual` |
| `owner_id` | integer | FK → users |
| `target_value` | float | Nullable |
| `direction` | varchar(30) | `higher_is_better` or `lower_is_better` |
| `is_active` | boolean | Default true |
| `is_demo` | boolean | Default false |
| `created_at` | timestamptz | Default now |

### `spi_measurements`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `spi_id` | integer | FK → SPIs, `ON DELETE CASCADE`, indexed |
| `period` | varchar(20) | Usually `YYYY-MM` |
| `value` | float | Required |
| `notes` | text | Nullable |
| `recorded_by_id` | integer | FK → users |
| `recorded_at` | timestamptz | Default now |
| `is_demo` | boolean | Default false |

Unique constraint (`spi_id`, `period`). Target status is computed from the latest measurement, direction, and target.

### `audits`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `reference` | varchar(30) | Unique, indexed, `AUD-YYYY-NNNN` |
| `title` | varchar(200) | Required |
| `scope` | text | Required |
| `scheduled_date` | date | Required |
| `completed_date` | date | Nullable |
| `auditor_id` | integer | FK → users |
| `status` | varchar(30) | Indexed; default `planned` |
| `summary` | text | Nullable |
| `is_demo` | boolean | Default false |
| `created_at` | timestamptz | Default now |

### `audit_findings`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `audit_id` | integer | FK → audits, `ON DELETE CASCADE`, indexed |
| `description` | text | Required |
| `severity` | varchar(20) | `low`, `medium`, `high` |
| `status` | varchar(20) | Indexed; default `open` |
| `corrective_action_id` | integer | FK → safety_actions, nullable |
| `created_at` | timestamptz | Default now |
| `is_demo` | boolean | Default false |

A finding’s corrective action is linked when the action is created with `audit_finding_id`.

---

## 8. Safety promotion

### `safety_bulletins`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `title` | varchar(200) | Required |
| `summary` | text | Required |
| `content` | text | Required |
| `category` | varchar(30) | `safety_alert`, `bulletin`, `lesson_learned` |
| `status` | varchar(20) | Indexed; `draft` or `published` |
| `published_by_id` | integer | FK → users, nullable |
| `published_at` | timestamptz | Nullable |
| `created_at` | timestamptz | Default now |
| `is_demo` | boolean | Default false |

### `safety_campaigns`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `title` | varchar(200) | Required |
| `description` | text | Required |
| `start_date` | date | Required |
| `end_date` | date | Required |
| `status` | varchar(20) | Default `planned`; `planned`, `active`, `completed` |
| `owner_id` | integer | FK → users |
| `created_at` | timestamptz | Default now |
| `is_demo` | boolean | Default false |

### `training_records`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `user_id` | integer | FK → users, indexed |
| `course_name` | varchar(200) | Required |
| `provider` | varchar(150) | Nullable |
| `completed_at` | date | Nullable |
| `expiry_date` | date | Nullable |
| `notes` | text | Nullable |
| `created_by_id` | integer | FK → users |
| `created_at` | timestamptz | Default now |
| `is_demo` | boolean | Default false |

Computed status: `scheduled` when no completion date, `expired` when expiry is before today, otherwise `completed`.

---

## 9. Audit trail

### `audit_log`

| Column | Type | Constraints / notes |
| --- | --- | --- |
| `id` | integer | Primary key |
| `actor_id` | integer | FK → users, nullable (system entries) |
| `actor_name` | varchar(150) | Snapshot of the actor’s name |
| `action` | varchar(80) | Indexed event key |
| `entity_type` | varchar(50) | Indexed |
| `entity_id` | varchar(50) | Indexed |
| `summary` | text | Human-readable description |
| `details` | JSON | Nullable structured context |
| `created_at` | timestamptz | Indexed |

The table name is singular: `audit_log`. It is append-only through the API.

---

## 10. Enumerations

### Roles

`accountable_manager`, `safety_manager`, `safety_officer`, `maintenance_manager`, `department_supervisor`, `compliance_manager`, `training_manager`, `technician`, `auditor`.

### Report

- Status: `submitted`, `under_review`, `classified`, `closed`, `rejected` (reserved).
- Category: `hazard`, `occurrence`, `near_miss`, `human_factors`, `maintenance_error`, `fod`, `tool_control`, `procedural`, `other`.
- Disposition: `hazard_indication`, `safety_concern`, `not_safety_related`.

### Hazard

- Status: `open`, `under_assessment`, `mitigation_in_progress`, `mitigation_verified`, `residual_assessed`, `risk_accepted`, `closed`.
- Category: `operational`, `maintenance_error`, `human_factors`, `equipment`, `environment`, `procedural`, `fod`, `other`.

### Risk

- Assessment type: `initial`, `residual`.
- Category: `low`, `medium`, `high`.

### Action

- Status: `open`, `in_progress`, `evidence_submitted`, `verified`, `cancelled`.
- Type: `mitigation`, `corrective`, `preventive`.

### Change

- Status: `draft`, `submitted`, `under_review`, `authorized`, `rejected`, `implemented`, `post_review_completed`.
- Type: `process`, `equipment`, `facility`, `organization`, `software`, `procedure`, `other`.

### Assurance

- SPI frequency: `monthly`, `quarterly`, `annual`.
- SPI direction: `higher_is_better`, `lower_is_better`.
- Audit status: `planned`, `in_progress`, `completed`.
- Finding severity: `low`, `medium`, `high`.
- Finding status: `open`, `closed`.

### Promotion

- Bulletin category: `safety_alert`, `bulletin`, `lesson_learned`.
- Bulletin status: `draft`, `published`.
- Campaign status: `planned`, `active`, `completed`.

---

## 11. Reference formats

| Entity | Format | Example |
| --- | --- | --- |
| Safety report | `RPT-YYYY-NNNN` | `RPT-2026-0007` |
| Hazard | `HAZ-YYYY-NNNN` | `HAZ-2026-0005` |
| Safety action | `ACT-YYYY-NNNN` | `ACT-2026-0006` |
| Change request | `MOC-YYYY-NNNN` | `MOC-2026-0003` |
| Audit | `AUD-YYYY-NNNN` | `AUD-2026-0003` |
| SPI | `SPI-NN` | `SPI-01` |

References are assigned after the row receives its database id. The year is the creation year.
