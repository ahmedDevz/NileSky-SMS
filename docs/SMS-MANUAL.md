# NileSky SMS Manual

**Organization:** NileSky Maintenance Services (fictional Egyptian MRO)
**Document:** Safety Management System Manual — Academic Prototype Edition
**Revision:** 1.0
**Date:** 2026-12-10

> **Academic notice.** NileSky Maintenance Services is fictional. This manual and the accompanying software are a university prototype. They are not approved by the Egyptian Civil Aviation Authority (ECAA), EASA, ICAO, or any other authority, and must not be used to make real operational safety decisions. Every person, report, hazard, audit, and measurement in the demonstration data is fictional.
>
> The manual follows the structure and intent of an ICAO-style SMS (four components, twelve elements) for teaching and demonstration. It does not reproduce regulatory text and does not claim regulatory compliance.

---

## 1. Document control

| Item | Detail |
| --- | --- |
| Document owner | Accountable Manager (demonstration role) |
| Maintained by | Safety & Quality department |
| Applies to | All fictional NileSky departments, locations, and roles in the prototype |
| Review cycle | At the end of each academic review, or when a workflow or permission changes |
| Related documents | [ARCHITECTURE.md](ARCHITECTURE.md), [DATA-MODEL.md](DATA-MODEL.md), [RBAC-MATRIX.md](RBAC-MATRIX.md), [WORKFLOWS.md](WORKFLOWS.md), [RISK-MATRIX.md](RISK-MATRIX.md), [API-REFERENCE.md](API-REFERENCE.md), [DEMO-AND-CLEAN-MODES.md](DEMO-AND-CLEAN-MODES.md), [TESTING.md](TESTING.md) |

### Revision history

| Revision | Date | Change |
| --- | --- | --- |
| 1.0 | 2026-12-10 | Initial academic edition covering the implemented prototype |

---

## 2. Purpose and scope

### 2.1 Purpose

The NileSky SMS provides a structured, traceable process for:

1. collecting safety reports from any employee;
2. identifying and assessing hazards;
3. deciding and tracking mitigation actions;
4. verifying that actions were actually implemented;
5. reassessing residual risk;
6. accepting residual risk at the right level of accountability;
7. closing hazards only when the process is complete;
8. managing change, assurance, and safety promotion;
9. preserving an audit trail of decisions and configuration changes.

The central safety chain is:

> **report → hazard → risk assessment → action → verification → residual assessment → acceptance → closure**

### 2.2 Scope

In scope:

- Base Maintenance, Line Maintenance, Component Maintenance, Safety & Quality, Compliance, Training, and the Executive Office.
- Main Maintenance Hangar, Airport Line Maintenance Station, and Component Maintenance Shop.
- Safety reports, hazards, the 5×5 risk method, safety actions, management of change, safety performance indicators, audits and findings, safety promotion, users and roles, and the audit trail.

Out of scope for the prototype:

- airworthiness release, maintenance forecasting, parts logistics, HR, finance, and flight operations;
- regulatory filing, occurrence reporting to an authority, and investigation case management;
- document management with binary files;
- production security controls (MFA, token revocation, rate limiting, TLS, backups).

### 2.3 Deliberate prototype boundaries

The SMS is a working software system, but it is intentionally bounded:

- Evidence is a text summary plus an optional reference, not an uploaded file.
- There are no notifications or reminders.
- The UI is English-only.
- Risk thresholds are project-defined, not regulatory values.
- The software is not certified and must not be used operationally.

---

## 3. Safety policy and objectives

### 3.1 Safety policy statement (demonstration)

NileSky Maintenance Services is committed to:

- protecting people, aircraft, equipment, and the environment from maintenance-related safety risk;
- encouraging every employee to report hazards and errors without fear of blame;
- assessing risk before acting, and verifying action effectiveness before claiming risk reduction;
- accepting residual risk only at the appropriate level of accountability;
- learning from reports, audits, indicators, and changes;
- maintaining records that allow decisions to be reconstructed.

### 3.2 Safety objectives (demonstration)

| Objective | Example measure in the prototype |
| --- | --- |
| Encourage reporting | Report volume trend over six months |
| Review reports promptly | Pending report reviews KPI |
| Control significant risk | High-risk hazard count; risk distribution |
| Close actions on time | Pending and overdue action KPIs |
| Verify before claiming reduction | Residual assessment gate (≥1 verified action; no unverified non-cancelled actions) |
| Accept risk accountably | High residual risk restricted to the Accountable Manager |
| Learn from assurance | SPI target status; audit findings and corrective actions |
| Promote safety | Published bulletins, campaigns, training records |

### 3.3 Just culture (prototype expression)

The prototype does not implement a full just-culture process. It supports the intent by:

- allowing confidential reports;
- separating the reporter from the reviewer and the action owner from the verifier;
- keeping an append-only audit trail;
- recording rationales and justifications for risk decisions;
- avoiding automatic blame or automatic risk reduction.

---

## 4. Safety organization and accountability

### 4.1 Roles

| Role | Primary SMS responsibility | Key limits |
| --- | --- | --- |
| Accountable Manager | Accountability for the SMS; accepts high residual risk; administers users/organization; authorizes and implements changes | Cannot create hazards, assess risk, create actions, or verify actions in the permission model |
| Safety Manager | Operates the SMS end to end: review, assessment, acceptance (low/medium), actions, verification, MOC, assurance, promotion | Cannot manage users or departments |
| Safety Officer | Reviews reports, assesses risk, creates and verifies actions, supports MOC implementation, assurance, promotion | Cannot accept risk, authorize changes, or read the audit trail |
| Maintenance Manager | Department-scoped operational management; creates hazards/actions/MOC drafts; implements changes; reads department reports | Cannot verify actions, assess/accept risk, or manage audits |
| Department Supervisor | Department-scoped supervision; creates hazards/actions/MOC drafts; implements changes | No `report:read_all`, no verification, no risk acceptance |
| Compliance Manager | Manages audits and findings; reads the audit trail and MOC records | Cannot create hazards/actions or assess risk |
| Training Manager | Manages safety promotion and training records | No hazard/risk/action/MOC/assurance access |
| Technician / Employee | Reports hazards and errors; updates and provides evidence for assigned actions | Cannot verify actions, assess risk, or access MOC |
| Auditor | Manages audits/findings; reads the audit trail and MOC records | Read-only outside audit management; cannot create hazards/actions |

The exhaustive permission matrix is in [RBAC-MATRIX.md](RBAC-MATRIX.md).

### 4.2 Safety committees (conceptual)

The prototype does not model committees, minutes, or terms of reference. It represents the decisions those forums would make:

- report review and classification (Safety Officer/Manager);
- risk assessment (Safety Officer/Manager);
- action ownership and verification (operational owners and safety practitioners);
- residual risk acceptance (Safety Manager for low/medium; Accountable Manager for high);
- change authorization (Accountable Manager/Safety Manager);
- audit and finding management (Compliance Manager, Auditor, Safety Manager).

A real organization would add a Safety Review Board, a Safety Action Group, and documented meeting records.

### 4.3 Accountability and authority

- Accountability cannot be delegated to the software. The system records who made a decision.
- The Accountable Manager is the only role permitted to accept **high** residual risk.
- Only users with `risk:accept` may accept low/medium residual risk.
- Only users with `hazard:close` may close a hazard, and only after acceptance.
- Only users with `action:verify` may verify evidence, and never their own action.

---

## 5. Safety risk management

### 5.1 Hazard identification

Hazards enter the system through:

1. **Safety reports** — any employee can submit a report; reviewers classify it as a hazard indication, a safety concern, or not safety related.
2. **Direct hazard creation** — authorized roles create a hazard and optionally link accessible reports.
3. **Management of change** — changes link the hazards they affect.
4. **Audits** — findings can generate corrective actions; findings are not automatically hazards.

A hazard records title, description, category, department, optional location, creator, status, and links to reports.

### 5.2 Risk assessment

The method is a documented 5×5 matrix:

- Likelihood 1–5 (Rare to Almost Certain).
- Severity 1–5 (Negligible to Catastrophic).
- Score = likelihood × severity.
- Low 1–4, Medium 5–12, High 15–25.

Every assessment requires a written rationale. Scores, categories, assessor, and date are stored; the method is exposed by `GET /api/risk/criteria`. Details and the full matrix are in [RISK-MATRIX.md](RISK-MATRIX.md).

**Initial assessment** must exist before hazard-linked mitigation actions. **Residual assessment** is a separate record made only after mitigation is verified. The system never edits the initial assessment to show improvement.

### 5.3 Risk treatment

Actions are recorded with:

- a link to a hazard or an audit finding (at least one is required);
- a title and description;
- an action type: mitigation, corrective, or preventive;
- an owner and due date;
- progress and evidence;
- independent verification.

The expected control order is documented (eliminate, substitute, engineering, administrative, PPE), but the prototype does not enforce a hierarchy.

### 5.4 Risk acceptance and closure

- Acceptance is possible only from `residual_assessed`.
- The acceptance references the specific residual assessment and requires a written justification.
- High residual risk: Accountable Manager only.
- Low/medium residual risk: Accountable Manager or Safety Manager.
- Closure requires `risk_accepted`, a residual assessment, and every action verified or cancelled.
- Closure records the closer, time, notes, and an audit event.

### 5.5 Segregation of duties

- An action owner cannot verify their own action.
- Technicians may update only actions assigned to them.
- The reviewer records a disposition and rationale.
- The verifier records a decision and notes.

---

## 6. Safety assurance

### 6.1 Safety performance indicators

SPIs define:

- code, name, definition, formula, unit, data source, and frequency;
- an owner;
- an optional target and a direction (`higher_is_better` or `lower_is_better`);
- measurements per period (unique per indicator and period).

Target status is computed from the latest measurement and the direction. A missing target or measurement produces `no_target`.

### 6.2 Audits and findings

- Audits are planned, progressed, and completed.
- A completed audit cannot be reopened in the prototype.
- Findings record severity and status.
- A finding may link a corrective action.
- Closing a finding with a linked corrective action requires that action to be verified.
- Verifying the corrective action also closes the finding.

### 6.3 Change management as assurance

Management of change ensures that proposed changes are assessed before authorization:

- draft → submitted → under review → authorized or rejected;
- authorization requires at least one linked hazard, each with an initial risk assessment;
- implementation is recorded only after authorization;
- post-implementation review is recorded after implementation.

### 6.4 Monitoring and review

The Overview page and `GET /api/dashboard/summary` provide:

- report volume and pending reviews;
- open hazards and high-risk hazards;
- pending and overdue actions;
- a six-month reporting trend;
- risk distribution using the latest assessment per open hazard;
- SPI target summary;
- recent activity.

All figures are computed from the database and filtered by the caller’s permissions, department scope, and confidentiality rules.

---

## 7. Safety promotion

### 7.1 Bulletins

- Categories: safety alert, bulletin, lesson learned.
- Draft or published.
- Non-managers only see published bulletins.
- Publishing is an explicit action.

### 7.2 Campaigns

- Planned, active, or completed.
- Visible to all authenticated users.
- Managed by Safety Manager, Safety Officer, or Training Manager.

### 7.3 Training

- Records capture user, course, provider, completion date, expiry date, and notes.
- Computed status: scheduled, completed, or expired.
- Non-managers see only their own records.
- Managed by Training Manager, Safety Manager, or Safety Officer.

### 7.4 Competence and awareness (conceptual)

The prototype records training but does not enforce competence gates, license validity, or authorization to perform maintenance. A real MRO would integrate those controls with the maintenance information system.

---

## 8. Safety reporting and confidentiality

### 8.1 Reporting

Any active user can submit a report with:

- title (5–200 characters);
- description (at least 20 characters);
- category;
- department (own department for scoped roles);
- optional location;
- confidentiality flag.

### 8.2 Review

A reviewer with `report:review`:

- starts review (optional);
- records a disposition and notes;
- `hazard_indication` or `safety_concern` → classified;
- `not_safety_related` → closed.

Reviewed reports cannot be reviewed again.

### 8.3 Confidentiality

A confidential report is visible only to:

- the reporter;
- holders of `report:confidential` (Accountable Manager, Safety Manager, Safety Officer).

Other users do not see it in lists or dashboards. When they view a hazard with a linked confidential report, the report title and reporter are masked.

### 8.4 Protection of reporters

The prototype does not implement retaliation controls, anonymous reporting, or separate reporter identity protection beyond the confidential flag. These are stated limitations, not hidden features.

---

## 9. Management of change

The MOC process covers process, equipment, facility, organization, software, procedure, and other changes.

Required content:

- title and description;
- change type;
- affected areas;
- safety impact;
- requesting department;
- linked hazards.

Rules:

- only drafts can be edited;
- hazards can be linked while draft or submitted;
- authorization requires at least one linked hazard and an initial assessment for each;
- authorization can approve or reject;
- implementation requires authorization;
- post-review requires implementation;
- rejected changes are terminal in the prototype.

---

## 10. Records, audit trail, and data integrity

### 10.1 What is recorded

- Reports, dispositions, reviewers, and notes.
- Hazards, status history via audit events, closure details.
- Initial and residual assessments with rationale.
- Risk acceptances with justification and acceptor.
- Actions, progress, evidence, verification/rejection, verifier.
- Changes, authorization, implementation, and post-review.
- SPIs and measurements.
- Audits and findings.
- Bulletins, campaigns, and training records.
- User and organization changes.
- Demo-data loading.
- Audit log entries with actor snapshot, action, entity, summary, structured details, and timestamp.

### 10.2 Audit trail properties

- Append-only through the API: no update or delete endpoint.
- Read requires `auditlog:read`.
- Filterable by entity type, entity id, action, and limit.
- Written in the same transaction as the domain change.

### 10.3 Data modes

The SMS supports two first-initialization modes:

- **Demo** — fictional operational records for teaching and evaluation.
- **Clean** — organization structure plus one initial administrator, with no operational records.

The seed is idempotent and non-destructive. It never deletes, truncates, or overwrites operational data. Demo-data loading from the console is refused when any operational record exists and states that nothing was deleted. See [DEMO-AND-CLEAN-MODES.md](DEMO-AND-CLEAN-MODES.md).

### 10.4 Retention and backup

The prototype does not implement retention schedules, archival, or automated backups. PostgreSQL data persists in the named volume `nilesky_pgdata`, and the volume must never be deleted with `docker compose down -v`. A real deployment would define retention, legal hold, backup, restore testing, and disposal.

---

## 11. Interfaces and dependencies

| Interface | Direction | Prototype behaviour |
| --- | --- | --- |
| Browser | User → SPA | React SPA served by Nginx on port 8081 |
| SPA → API | Frontend → backend | `/api/` proxied by Nginx to FastAPI |
| API → database | Backend → PostgreSQL | SQLAlchemy; migrations by Alembic |
| Identity | Local accounts | Email/password with Argon2 and JWT |
| External authorities | Not integrated | No regulatory filing or external notification |
| Email/SMS/push | Not integrated | No notifications |
| File stores | Not integrated | Evidence is text plus optional reference |

The software depends on Docker Compose for the reference deployment. Python is not required on the host.

---

## 12. Limitations and improvement plan

### 12.1 Known limitations

- Not certified, not production-hardened, and not for operational use.
- No evidence file upload or document management.
- No notifications, reminders, or escalation.
- No action-cancellation endpoint (the status is modelled and respected).
- No report `rejected` path in the current review endpoint (enum reserved).
- No pagination beyond capped limits and no exports.
- No refresh tokens, revocation, MFA, or login throttling.
- No Arabic localization/RTL.
- No automated frontend component tests; Playwright covers core journeys.
- Risk thresholds are project decisions, not regulatory values.

### 12.2 Improvement plan

1. Add evidence file storage with malware scanning and access control.
2. Add notification and escalation for assignments and overdue actions.
3. Add an explicit cancellation workflow with justification and audit.
4. Add pagination, export, and reporting for large registers.
5. Add MFA, token rotation/revocation, and login throttling.
6. Add Arabic/RTL localization if required.
7. Expand automated testing to component and full cross-role workflows.
8. Conduct a security review before any real deployment.

---

## 13. Verification of this manual

Statements in this manual were checked against the implemented code and the verified test runs recorded in [TESTING.md](TESTING.md) and [IMPLEMENTATION_STATUS.md](../IMPLEMENTATION_STATUS.md). Where the prototype differs from a real SMS, the difference is stated as a limitation rather than presented as a feature.
