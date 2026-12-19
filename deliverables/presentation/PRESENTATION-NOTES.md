# NileSky SMS — Presentation Speaker Notes

These notes accompany `NileSky_SMS_Presentation.pptx` (15 slides). Target duration: 12–15 minutes. Demonstration uses the live application in read-only mode with existing seeded demo records. No passwords are shown; credentials are pre-filled by the login page demo-account buttons.

## Slide 1 — Title: NileSky SMS
- Introduce the project: "NileSky SMS, an academic Safety Management System prototype."
- State the fictional organization: NileSky Technical Services, a fictional MRO in Cairo, Egypt.
- Set boundaries up front: demo/fictional data only; not ICAO/ECAA certified; not production-ready.
- Tell the audience what they will see: a live, read-only walkthrough of the implemented safety workflow.

## Slide 2 — Problem Statement
- Maintenance environments handle safety-critical work (parts receiving, tools, defects, procedures, ground incidents).
- When reporting and follow-up live in email/paper/spreadsheets, ownership and evidence get lost and audits become difficult.
- The real need is a traceable chain: report → hazard → risk assessment → mitigation → verification → acceptance → closure.
- Managers also need visibility: open hazards, overdue actions, risk profile, and proof of follow-up.
- NileSky SMS addresses this as a controlled, role-based web prototype for a fictional MRO.

## Slide 3 — Fictional MRO Organization & Context
- Describe the fictional setting: NileSky Technical Services, MRO, Cairo, with Base/Line/Component Maintenance, Engineering & Planning, Quality & Safety, Store/Logistics, and Training.
- Explain why MRO fits: realistic maintenance scenarios and natural role separation.
- Mention the demo roles (Accountable Manager, Safety Manager/Officer, Maintenance Manager, Supervisors, Technicians, Compliance, Training, Auditor).
- Re-state the boundary: the organization, people, and records are fictional; no real operator data.

## Slide 4 — Safety Management System Fundamentals
- Walk the four SMS components and map each to the application:
  - Safety Policy & Objectives: documented SMS manual/policy, role accountability, Accountable Manager authority for high-risk acceptance.
  - Safety Risk Management: reports, hazard register, 5×5 risk assessments, actions, MOC.
  - Safety Assurance: SPIs/measurements, audits/findings, audit trail, dashboard KPIs.
  - Safety Promotion: bulletins, campaigns, training records.
- State clearly: conceptual alignment with ICAO Annex 19 / Doc 9859 principles; not certification or approval.

## Slide 5 — Project Objectives and Scope
- Objective: a working local SMS web app that demonstrates the primary safety lifecycle with enforced rules.
- In scope: the implemented modules (reports, hazards, risk, actions, MOC six-state flow, SPIs/audits/findings, promotion, training, audit log, admin) plus Docker deployment and tests.
- Out of scope: production hardening (HTTPS/MFA/rate limiting/SSO), notifications, exports, file uploads, mobile app, regulatory approval.
- Call out the known scope decision: MOC is implemented as a documented six-state workflow (partial against the original nine-stage request).

## Slide 6 — System Architecture
- Explain the runtime: browser → Nginx frontend container (serves SPA, proxies /api) → FastAPI backend (auth, RBAC, workflow rules, audit logging) → PostgreSQL.
- Mention Docker Compose, persistent `nilesky_pgdata` volume, and startup sequence (DB healthcheck, Alembic migrations, non-destructive seed, Uvicorn).
- Mention key controls: JWT auth, server-side RBAC, department scoping, confidential-report handling.
- Note this is a local academic deployment, not production-hardened.

## Slide 7 — Main Application Modules
- Give a one-line purpose per module: Overview, Reports, Hazards & Risk, Actions, MOC, Assurance, Promotion, Admin/Audit Trail.
- Emphasize role-based navigation: users see what their permissions allow.
- Transition: "Now I will show these modules in the real running application."

## Slide 8 — Safety Reporting and Hazard Management
- Left screenshot: RPT-2026-0006 ("Incorrect part tag found at receiving inspection"), classified, confidential, linked to HAZ-2026-0004.
- Right screenshot: hazard register showing tracked hazards with status, risk, and ownership.
- Explain the flow: a report is reviewed/classified; a hazard is created/linked; confidentiality is enforced by role/permission.
- Mention the demo check: Technician cannot see other users' confidential report content; Safety Officer (with confidential permission) can.

## Slide 9 — 5×5 Risk Assessment
- Explain the matrix: score = likelihood × severity (1–5 each). Low 1–4, Medium 5–12, High 15–25.
- Initial assessment is required before a mitigation action can be created.
- Residual assessment is recorded after mitigation is verified.
- High residual acceptance is restricted to the Accountable Manager role.
- Use the real example: HAZ-2026-0004 initial 2×4=8 (Medium), residual 1×4=4 (Low), accepted.
- State thresholds are project-defined for the prototype.

## Slide 10 — Safety Mitigation Lifecycle
- Walk the end-to-end chain on the real seeded case (read-only):
  - RPT-2026-0006 classified → HAZ-2026-0004 identified.
  - Initial risk 2×4=8 (Medium) recorded.
  - ACT-2026-0005 assigned (Ahmed Fathy), evidence submitted, independently verified (Nour Hassan) — verifier is not the owner.
  - Residual risk 1×4=4 (Low) recorded; risk accepted; hazard closed.
- Point out the guards: no action before initial assessment; no self-verification; no residual before all actions verified; no closure before acceptance.
- Reiterate: read-only walkthrough of existing records; no transitions re-executed.

## Slide 11 — Management of Change and Safety Assurance
- MOC (left): show MOC-2026-0001/0002/0003 in different states. Explain the implemented six-state flow: draft → submitted → under_review → approved → implemented → post_review_completed.
- Be transparent: this is the documented partial area; the full nine-stage model was not implemented.
- Assurance (right): 6 SPIs (SPI-01..SPI-06) with on-target/off-target status computed from latest measurement; 3 audits; 2 open findings.
- Connect to SMS Assurance: monitoring performance and auditing for evidence.

## Slide 12 — RBAC and Security
- Explain server-side enforcement: JWT auth, RBAC permissions checked by API, department scoping, confidential-report masking.
- Give concrete demo checks (read-only): Technician blocked from Admin/Audit Trail/Changes; /hazards/3 returns 403 for cross-department Technician; confidential report hidden from Technician but visible to Safety Officer.
- Mention audit log records workflow events.
- Be honest about prototype limits: no MFA, no rate limiting, no token revocation, JWT in localStorage, HTTP local demo.

## Slide 13 — Live Application Screenshots
- Use this as the visual recap: dashboard KPIs, hazard detail, risk assessment, promotion, administration.
- Point out the admin screen confirms demo mode and 43 operational records.
- Confirm these are real screenshots captured from the running application at http://localhost:18081 (local demo instance) / project demo environment.

## Slide 14 — Testing and Acceptance Results
- Report the verified results: 45 backend tests passed; Docker frontend build passed; TypeScript check passed; 5 Playwright E2E tests passed.
- Final acceptance audit (2026-12-10): primary safety lifecycle PASS; RBAC/confidentiality/department scoping PASS; 5×5 matrix/SPI/audit trail PASS; MOC PARTIAL.
- State the preservation rule: no reset, no reseed, no destructive commands; data unchanged.
- Do not claim unrun tests or production readiness.

## Slide 15 — Limitations and Conclusion
- Summarize limitations: MOC six-state flow; evidence text/reference only; no notifications/exports/file uploads; no production security hardening; English-only; clean-mode UI not live-demoed.
- Conclusion: NileSky SMS demonstrates a structured, auditable SMS workflow for a fictional MRO with real enforced behavior and documented evidence.
- End with disclaimer: fictional org/data, conceptual ICAO alignment only, not certified/approved, not production-ready.
- Invite questions; refer to DEMO-QA.md for prepared answers.
