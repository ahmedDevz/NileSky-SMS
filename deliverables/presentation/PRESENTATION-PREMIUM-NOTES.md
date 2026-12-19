# NileSky SMS — Premium Presentation Speaker Notes

These notes accompany `deliverables/presentation/NileSky_SMS_Presentation_Premium.pptx` (15 slides, 16:9).
Target duration: 12–15 minutes. Demo style: read-only walkthrough using existing seeded demo records (no workflow transitions re-executed, no data changes).

## Slide 1 — Cinematic opening: NileSky SMS
**Purpose:** Set identity, tone, and boundaries.
- Pause briefly as the opening animation plays (aircraft motion/fade + dark runway theme).
- Say: "NileSky SMS is an academic Safety Management System prototype for NileSky Technical Services — a fictional Maintenance, Repair and Overhaul organization in Cairo."
- State the boundary immediately: "Everything you will see uses fictional demo data. This is not ICAO or ECAA certified, and it is not production-ready or approved for operational use."
- Transition: "The story I will show is simple: how one maintenance safety report becomes a controlled safety decision."

## Slide 2 — The problem
**Purpose:** Explain why the system exists.
- MRO operations generate safety-critical signals: wrong part tags, FOD/tool control, procedure changes, ground incidents.
- The real risk is fragmented follow-up: unclear ownership, scattered evidence, missed overdue actions, poor management visibility.
- Point to the needed chain (Report → Hazard → Risk → Action → Verify → Close).
- Transition: "To make this realistic, we used a fictional but structured MRO context."

## Slide 3 — Context: fictional MRO
**Purpose:** Make the scenario credible without claiming real operations.
- NileSky Technical Services: fictional MRO, Cairo, Egypt. Departments include Base/Line/Component Maintenance, Engineering & Planning, Quality & Safety, Store/Logistics, Training.
- Demo roles: Accountable Manager, Safety Manager/Officer, Maintenance Manager, Supervisors, Technicians, Compliance, Training, Auditor.
- Why it fits: realistic maintenance scenarios and natural role separation.
- Boundary: no real airline/operator data; no real incident.

## Slide 4 — SMS fundamentals (four components)
**Purpose:** Map SMS theory to the actual product.
- Safety Policy & Objectives: documented SMS manual/policy/scope, explicit roles, Accountable Manager authority for high-residual-risk acceptance.
- Safety Risk Management: reports, hazard register, 5×5 assessments, mitigation actions with evidence/verification, MOC (documented six-state flow).
- Safety Assurance: SPIs/measurements with target status, audits/findings, audit trail, dashboard KPIs.
- Safety Promotion: bulletins, campaigns, training records.
- Say "conceptual alignment with ICAO Annex 19 / Doc 9859 principles" — not certification.

## Slide 5 — Project scope
**Purpose:** Show what was delivered and what was not claimed.
- Objectives: working local SMS web app; primary lifecycle end-to-end with enforced rules; RBAC/department scoping/confidentiality; assurance/promotion/auditability; Docker Compose demo/clean modes.
- Delivered: the modules listed, FastAPI + PostgreSQL + React/Nginx, tests and acceptance evidence.
- Out of scope: production hardening (HTTPS/MFA/rate limiting/SSO), notifications/exports/file uploads/mobile app, regulatory certification/operational approval.
- Note: MOC is implemented as a documented six-state workflow (partial against the original nine-stage request).

## Slide 6 — Architecture
**Purpose:** Show the implementation is real and inspectable.
- Browser uses React SPA served by Nginx.
- Nginx proxies /api to FastAPI.
- FastAPI handles JWT auth, server-side RBAC, workflow/state guards, and audit logging.
- PostgreSQL stores data in persistent Docker volume.
- Docker Compose local deployment; startup: DB healthcheck → Alembic migrations → non-destructive seed → Uvicorn.
- Transition: "Now let's look at the actual product."

## Slide 7 — Product experience
**Purpose:** Orient the audience before the scenario.
- Real dashboard screenshot (not mockup): KPIs, recent risk profile, recent activity, SPI snapshot.
- Module map: Reports, Hazards & Risk, Actions, MOC, Assurance, Promotion/Admin.
- Emphasize: navigation is role-aware and API enforces permissions.

## Slide 8 — Step 1: The report (RPT-2026-0006)
**Purpose:** Start the real scenario.
- RPT-2026-0006 "Incorrect part tag found at receiving inspection" — fictional, existing seeded record.
- Status classified (hazard indication); confidential; department/context captured; reviewer recorded; linked hazard HAZ-2026-0004.
- Clarify terms: report = submitted observation/signal; hazard = identified dangerous condition; risk = assessed likelihood/severity.
- Transition: "The report is reviewed and linked to a hazard, which must then be assessed."

## Slide 9 — Step 2: Hazard & 5×5 risk
**Purpose:** Explain the risk decision.
- HAZ-2026-0004 "Incorrect part identification during receiving" (fictional).
- 5×5 matrix: score = likelihood × severity. Low 1–4, Medium 5–12, High 15–25. Project-defined thresholds (not universal ICAO/EASA/ECAA thresholds).
- Initial assessment: 2 × 4 = 8 (Medium). Residual: 1 × 4 = 4 (Low).
- Initial and residual are separate historical records.
- Rules: initial assessment required before mitigation action; residual requires verified mitigation evidence; high residual acceptance is Accountable Manager only. Low/medium residual acceptance can be performed by an authorized role (AM or Safety Manager per RBAC). This example is Low (4), so acceptance by the authorized safety role is consistent.
- Transition: "With the initial risk recorded, the team can assign and control mitigation."

## Slide 10 — Step 3: Mitigation lifecycle
**Purpose:** Show enforced workflow, not just screens.
- Walk the lifecycle: Report → Hazard → Initial risk → Action → Independent verification → Residual risk → Acceptance → Closure.
- ACT-2026-0005: assigned, evidence submitted, independently verified. Verifier is not the action owner.
- Guards: no action before initial assessment; no self-verification; no residual before actions verified; no closure before acceptance.
- Important: closing an action does not automatically reduce risk — residual risk is reassessed as a separate record.

## Slide 11 — Step 4: Controlled decision
**Purpose:** Close the scenario with evidence.
- HAZ-2026-0004 outcome: initial 8 (Medium), ACT-2026-0005 verified, residual 4 (Low), acceptance recorded, hazard closed with notes.
- Read-only demo: existing seeded record; no transitions re-executed.
- Point: the system records who did what, when, and on what evidence.

## Slide 12 — Change & assurance
**Purpose:** Cover MOC and Safety Assurance honestly.
- MOC: three seeded change requests in different states.
- Actual implemented flow: draft → submitted → under_review → authorized/rejected → implemented → post_review_completed.
- Be explicit: this is a documented six-state workflow and is partial against the originally requested nine-stage model. There is no "approved", "pending approval", or "closed" MOC state in the implementation.
- Assurance: 6 SPIs with latest-measurement target status, 3 audits, 2 open findings. Supports monitoring/evidence.

## Slide 13 — Promotion & trust controls
**Purpose:** Show communication and security controls.
- Promotion: bulletins and campaigns (draft/published handling).
- RBAC/security: JWT + Argon2; server-side permission checks; department scoping; confidential report masking/403; audit trail.
- Demo checks (read-only): Technician cannot access Admin/Audit Trail/Changes; cross-department hazard detail denied; confidential report hidden/masked for unauthorized users.
- Prototype limits: no MFA/rate limiting/token revocation; JWT in localStorage; local HTTP demo; no production hardening.

## Slide 14 — Verification
**Purpose:** Prove tested behavior.
- Backend automated tests: 45 passed.
- Playwright E2E: 5 passed.
- TypeScript check: pass.
- Docker frontend build: pass.
- Primary safety lifecycle: PASS.
- RBAC/confidentiality/department scoping: PASS.
- 5×5 matrix/SPI/audit trail: PASS.
- MOC workflow: PARTIAL (documented six-state flow; not full nine-stage model).
- Acceptance baseline preserved: no reset/reseed, no destructive commands, no data mutation.

## Slide 15 — Closing: controlled decision backed by evidence
**Purpose:** End with value + honest disclaimer.
- NileSky SMS demonstrates a traceable, controlled SMS workflow for a fictional MRO: report → hazard → 5×5 risk → mitigation → independent verification → residual risk → acceptance → closure, plus RBAC and auditability.
- Disclaimer: fictional organization and demo data; conceptual ICAO SMS alignment only; not ICAO/ECAA certified or approved; not production-ready; MOC six-state flow is partial.
- Invite questions. Likely questions: "Is it certified?" (no). "Can it be used operationally?" (no, academic prototype). "Why is MOC partial?" (six-state implemented/documented; nine-stage not fully implemented). "How is risk calculated?" (5×5 likelihood×severity, project-defined thresholds).
