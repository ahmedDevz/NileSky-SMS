# NileSky SMS — Academic Q&A

These answers are based on the implemented prototype and the verified behavior. They are concise by design. The prototype is an academic prototype: it is not certified, and regulatory applicability requires a formal assessment.

---

## 1. What is an SMS?

An SMS (Safety Management System) is a structured process for collecting safety reports, identifying hazards, assessing risk, deciding and tracking mitigation actions, verifying that actions were actually implemented, reassessing residual risk, accepting residual risk at the right level of accountability, and closing hazards once the process is complete. On top of that core chain it supports Management of Change, safety assurance (SPIs, audits, findings), safety promotion, role-based access control, and an audit trail.

## 2. Why did you choose an MRO organization?

The prototype targets a fictional maintenance organization, "NileSky Maintenance Services", an Egyptian MRO. The demo data (hangar bay, line maintenance station, component shop, tool control, calibration, spill containment) matches the maintenance tasks the system models. An MRO setting was chosen because the SMS concepts — reports, hazards, risk, actions, verification, residual risk, assurance indicators — map naturally onto maintenance operations. The organization, people, and records are fictional.

## 3. What are the four SMS components?

The four components (as presented in the application and manual) are:

1. **Safety Policy and governance** — roles, accountability, segregation of duties, and the audit trail.
2. **Safety Risk Management** — safety reports, hazard register, the 5×5 risk method (initial and residual assessments), risk acceptance, and safety actions with evidence and independent verification.
3. **Safety Assurance** — safety performance indicators (SPIs), audits, and audit findings.
4. **Safety Promotion** — bulletins, campaigns, and training records.

## 4. What is the difference between a report, a hazard, and a risk?

- A **report** is an employee-submitted record (title, description, category, department, optional location, confidentiality flag) with a review status and disposition (`submitted`, `under_review`, `classified`, or `closed`). It is the first signal; it can be classified as a hazard indication, a safety concern, or not safety related.
- A **hazard** is a registered condition in the hazard register. Hazards are created from classified reports or directly, and they carry a lifecycle (open, under assessment, mitigation in progress, mitigation verified, residual assessed, risk accepted, closed). A hazard links to the reports that identified it.
- A **risk** is an assessment of a hazard: an initial assessment (before actions) and, later, a separate residual assessment (after mitigation is verified). Each assessment records likelihood, severity, a rationale, and a computed score and category. Risk acceptance is a separate decision that references the residual assessment.

In short: a report raises the issue, a hazard registers the issue, and risk assesses it.

## 5. How does the 5×5 matrix work?

The method is a project-defined 5 A-5 matrix:

- Likelihood 1–5: Rare, Unlikely, Possible, Likely, Almost Certain.
- Severity 1–5: Negligible, Minor, Moderate, Major, Catastrophic.
- Score = likelihood × severity.
- Categories: Low 1–4, Medium 5–12, High 15–25.

The full matrix (all 25 likelihood/severity cells) is exposed by `GET /api/risk/criteria` and rendered in the risk matrix on the hazard detail page. The thresholds are NileSky design decisions, not universal ICAO, EASA, or ECAA values.

## 6. Why are initial and residual risk separate?

The initial assessment is recorded before any mitigation action and must exist before actions can be created. It is never edited once actions exist. Verification of actions changes action status; it does not change the recorded risk. The residual assessment is a new assessment row recorded only after mitigation is verified and every non-cancelled action is verified. Storing them separately makes risk reduction explicit and auditable: the initial score stays visible, and the residual score is shown next to it.

## 7. Why is independent action verification important?

An action owner records the evidence; a different user verifies it. The system forbids an owner from verifying their own action (403), and only users with the `action:verify` permission can verify or reject evidence. This separation prevents self-certification: "someone did the work" is not the same as "someone checked that the work was done".

## 8. Who can accept high risks?

Only the **Accountable Manager** can accept a hazard whose residual risk category is `high`. Other roles that hold the `risk:accept` permission (for example the Safety Manager for low/medium residual risk) receive 403 for a high residual risk. This rule was verified in the acceptance audit with a temporary record that was removed afterwards.

## 9. How does RBAC work?

Authentication uses signed JWTs (Argon2 password hashes, 8-hour token). Authorization is enforced in the backend by a central permission catalogue and `require_permission(...)` dependencies. The frontend hides unavailable navigation and controls using the same permission list from `/api/auth/me`, but the backend is authoritative: direct API calls are still checked.

Roles and permissions (verified from the live accounts):

- Accountable Manager: full governance (users, departments, risk acceptance, audit log, MOC authorize/implement, action updates, hazard updates, report read all, confidential report access).
- Safety Manager: nearly all operational permissions (review, assess, accept low/medium risk, close hazards, verify actions, MOC authorize/implement, assurance, promotion, audit management, audit log read).
- Safety Officer: report review, risk assessment, action create/update/verify, MOC implement, assurance, promotion, report read all, confidential report access.
- Maintenance Manager / Department Supervisor: hazard and action create/update, MOC create/implement, department scoping.
- Technician: report create, update assigned actions only.
- Compliance Manager / Auditor: audit management, audit log read, change read.

Department-scoped roles (Maintenance Manager, Department Supervisor, Technician) only see and act on records in their own department; cross-department detail access returns 403.

## 10. What is the role of Safety Assurance?

Safety Assurance covers:

- **SPIs**: indicators define code, name, definition, formula, unit, data source, frequency, owner, an optional target and a direction (`higher_is_better` or `lower_is_better`). Measurements are unique per indicator and period. Target status is computed from the latest measurement.
- **Audits**: planned → in_progress → completed; a completed audit cannot be reopened.
- **Findings**: severity and status; closing a finding that has a linked corrective action requires that action to be verified (verifying the corrective action also closes the finding).

## 11. What does MOC do?

Management of Change records change requests (type, affected areas, safety impact, department, linked hazards) and routes them through the implemented flow: draft → submitted → under_review → authorized/rejected → implemented → post_review_completed. Authorization requires at least one linked hazard and an initial risk assessment for every linked hazard. Implementation and post-review are recorded after authorization. Note: the implementation uses the documented six-state flow, not the requested nine-stage Impact Assessment / Risk Assessment / Pending Approval / Closed model; this is a documented limitation.

## 12. How are SPIs calculated?

An SPI is not a formula that is evaluated for you. It is an indicator definition (code, name, definition, formula text, unit, data source, frequency, owner, optional target, direction). Measurements are entered per period; one measurement per (SPI, period) is allowed. Target status is computed from the latest measurement: `on_target` when the latest value meets the target in the direction of "better", `off_target` otherwise, and `no_target` when there is no target or no measurement.

## 13. How does Demo Mode differ from Clean Mode?

- **Demo mode** creates 11 fictional demo users plus 43 operational records (7 reports, 5 hazards, 6 actions, 3 change requests, 6 SPIs with measurements, 3 audits, 2 findings, 3 bulletins, 2 campaigns, 8 training records) and sets `data_mode` = `demo`; the UI shows a "DEMO DATA" banner.
- **Clean mode** creates only the organization structure (7 departments, 3 locations) and one initial Accountable Manager; it has no operational records and sets `data_mode` = `clean`; no demo banner.

The seed is idempotent and non-destructive: it skips when operational records exist, and the Administration demo-data loader refuses (409) when any operational record is present.

## 14. How does the application relate to ICAO Annex 19 and Doc 9859?

The project follows the **structure and intent** of an ICAO-style SMS (four components, twelve elements) for teaching and demonstration. It does not reproduce regulatory text, and it does not claim alignment with ICAO Annex 19 or Doc 9859. The manual and the application clearly state that the prototype is not approved by ECAA, EASA, ICAO, or any other authority, and must not be used for real operational safety decisions. Regulatory applicability would require a formal assessment.

## 15. What are the current limitations?

Documented limitations of the accepted prototype:

- Management of Change uses the documented six-state flow, not the requested nine-stage model.
- Evidence is a text summary plus an optional external reference; there is no file upload or document store.
- No notifications, reminders, email, or push.
- No action-cancellation endpoint (the `cancelled` status is modelled and respected by residual/closure rules).
- No report `rejected` path in the current review endpoint (the enum is reserved).
- No pagination UI, exports (PDF/Excel/CSV), or bulk operations.
- No token revocation, refresh tokens, MFA, or login rate limiting; JWTs are stored in `localStorage` (8-hour expiry).
- HTTP only; no HTTPS or production reverse-proxy hardening.
- English-only UI; no Arabic localization or RTL.
- No frontend unit/component tests; Playwright covers essential user journeys.
- Responsive/mobile and cross-browser behaviour were not tested.
- Risk thresholds are project-defined decisions, not regulatory values.
- Clean-mode UI presentation was not tested (clean seed and API behaviour were verified in an isolated scratch database).

## Why is the application not production-ready?

It is an academic prototype: it has no production security hardening (no HTTPS, no rate limiting, no MFA, no token revocation), no evidence file storage, no notifications, no export, no backup/retention automation, and a partial MOC stage model. It must not be presented as an operational or certified SMS. Formal assessment is required before any regulatory or operational use.

---

## General disclaimer for the committee

Every person, report, hazard, action, assessment, and measurement in the demo data is fictional. The application does not claim regulatory certification or compliance with ICAO Annex 19 or Doc 9859, and it must not be used for real operational safety decisions.
