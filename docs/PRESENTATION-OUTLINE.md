# NileSky SMS — Presentation Outline

A concise 10–12 slide outline for a 12–15 minute academic demonstration. The application runs at **http://localhost:8081** (login page and UI) with the API at **http://localhost:8000** and docs at **http://localhost:8000/docs**.

For each slide: **Key points**, **Suggested visual**, **Presenter notes**.

> No screenshot files are included. Suggested visuals refer to real screens of the running application (for example the Overview page, the hazard detail for `HAZ-2026-0004`, the action detail for `ACT-2026-0005`). Take screenshots during the live demo if needed.

---

## Slide 1 — Title and Project Overview

- **Key points**
  - NileSky SMS: an academic prototype of a Safety Management System for the fictional Egyptian MRO "NileSky Maintenance Services".
  - Demonstrates the safety cycle: report → hazard → risk assessment → action → evidence → verification → residual risk → acceptance → closure.
  - React 18 + TypeScript frontend, Python 3.12 + FastAPI backend, PostgreSQL 16, Docker Compose, Nginx.
  - Academic disclaimer: not ECAA/EASA/ICAO-approved, not certified.
- **Suggested visual:** Login page at http://localhost:8081 (brand panel, "Academic prototype" note) or the Overview page after sign-in.
- **Presenter notes:** Say the system is fictional and must not be used for real operational safety decisions. Mention the demo data mode banner.

## Slide 2 — Problem Statement

- **Key points**
  - Maintenance organizations need a traceable process for reporting, hazard identification, risk assessment, mitigation, verification, residual risk reassessment, and closure.
  - The prototype demonstrates the workflow with real state transitions, guards, and an audit trail.
  - Out of scope for the prototype: file upload evidence, notifications, exports, token revocation, MFA, HTTPS.
- **Suggested visual:** The hazard detail for `HAZ-2026-0004` showing the workflow status steps (registered, initial risk assessed, actions created, all actions verified, residual risk assessed, residual risk accepted, hazard closed).
- **Presenter notes:** Frame this as a teaching prototype, not a solution to a real organizational problem.

## Slide 3 — NileSky Organization and Operational Context

- **Key points**
  - Fictional departments: Safety & Quality, Base Maintenance, Line Maintenance, Component Maintenance, Compliance, Training, Executive Office.
  - Locations: Main Maintenance Hangar, Airport Line Maintenance Station, Component Maintenance Shop.
  - Demo accounts for each role (Accountable Manager, Safety Manager, Safety Officer, Maintenance Manager, Department Supervisor, Compliance Manager, Training Manager, Technicians, Auditor).
- **Suggested visual:** The sign-in page with the demo account buttons (Safety Manager, Safety Officer, Accountable Manager, Technician).
- **Presenter notes:** Emphasize that all data is fictional.

## Slide 4 — SMS Fundamentals

- **Key points**
  - Four SMS components: Safety Policy and governance; Safety Risk Management; Safety Assurance; Safety Promotion.
  - Core safety chain: report → hazard → initial risk → action → evidence → verification → residual risk → acceptance → closure.
  - Segregation of duties: action owner cannot verify own action; high residual risk only Accountable Manager; closure only after acceptance.
- **Suggested visual:** The risk matrix card on the hazard detail (5×5 matrix with Initial/Residual markers).
- **Presenter notes:** Keep the language plain; avoid regulatory claims.

## Slide 5 — System Architecture and Technology Stack

- **Key points**
  - Browser (React 18, TypeScript, Vite, Tailwind, React Router, TanStack Query) → Nginx SPA + `/api/` proxy → FastAPI backend (Python 3.12, SQLAlchemy 2, Pydantic 2, PyJWT, Argon2) → PostgreSQL 16.
  - Alembic migrations; Docker Compose (db, backend, frontend).
  - Health endpoints: `http://localhost:8081/api/health` and `http://localhost:8000/api/health`.
- **Suggested visual:** The Overview page (KPIs, trend, risk distribution, SPI summary, recent activity).
- **Presenter notes:** Mention that the frontend build in Docker is the canonical build path in this environment.

## Slide 6 — Main Application Modules

- **Key points**
  - Modules: Overview, Safety Reporting, Hazards & Risks, Safety Actions, Management of Change, Safety Assurance, Safety Promotion, Administration, Audit Trail.
  - Each module page and detail view loads from the API; no hard-coded mock records.
- **Suggested visual:** The module navigation (sidebar) with the visible links for the Accountable Manager: Overview, Safety Reporting, Hazards & Risks, Safety Actions, Management of Change, Safety Assurance, Safety Promotion, plus Administration and Audit trail.
- **Presenter notes:** Note that the visible links depend on the signed-in role.

## Slide 7 — Safety Reporting and Hazard Management

- **Key points**
  - Submit reports (title, description, category, department, location, confidentiality flag).
  - Review and classify reports (hazard indication, safety concern, not safety related).
  - Hazard register; link reports to hazards; hazard lifecycle with closure guards.
  - Confidential reports are hidden or masked for unauthorized viewers.
- **Suggested visual:** Report detail for `RPT-2026-0006` and hazard detail for `HAZ-2026-0004`.
- **Presenter notes:** Show the classified report and the linked hazard; mention the confidential report masking.

## Slide 8 — Risk Assessment and Mitigation Lifecycle

- **Key points**
  - 5×5 matrix: score = likelihood × severity; Low 1–4, Medium 5–12, High 15–25.
  - Initial assessment required before actions; residual assessment required after all non-cancelled actions are verified.
  - Verification never edits the initial assessment; closing an action never automatically lowers risk.
  - Risk acceptance from the residual assessment; high residual only Accountable Manager; closure only after acceptance.
- **Suggested visual:** Hazard detail for `HAZ-2026-0004` — risk assessment history (Initial Medium · 8, Residual Low · 4) and the workflow status steps.
- **Presenter notes:** Point out that the initial (8) and residual (4) are separate rows.

## Slide 9 — Safety Assurance and MOC

- **Key points**
  - SPIs with targets and computed target status; audits (planned → in_progress → completed, no reopen); findings with severity and closure rules.
  - MOC flow (documented six-state flow; not the requested nine-stage model).
- **Suggested visual:** Assurance page (SPI list with target status) and the Changes list (`MOC-2026-0001` implemented, `MOC-2026-0002` submitted, `MOC-2026-0003` post_review_completed).
- **Presenter notes:** State the MOC limitation explicitly.

## Slide 10 — Security and Role-Based Access

- **Key points**
  - JWT authentication; backend-enforced RBAC via a central permission catalogue; department scoping; confidential report rules; segregation of duties (owner cannot verify own action).
  - Frontend mirrors permissions for navigation, but the API is authoritative.
- **Suggested visual:** The Technician view showing the missing Administration, Audit trail, and Management of Change links (or the access-restricted state of /admin).
- **Presenter notes:** Show that a Technician cannot open /admin or /audit-trail.

## Slide 11 — Testing and Acceptance Results

- **Key points**
  - Backend suite: 45 passed; browser E2E: 5 passed; TypeScript check passes; Docker frontend build succeeds.
  - Final acceptance audit (2026-12-10): primary safety lifecycle PASS, RBAC/confidentiality/5×5 matrix/SPI/audit trail PASS, MOC PARTIAL.
  - Data preserved: 43 operational records, 11 demo users; no reset, no volume deletion.
- **Suggested visual:** Overview page KPIs (database-driven values) or the audit trail.
- **Presenter notes:** Do not overstate: present results as recorded in the documentation.

## Slide 12 — Limitations and Conclusion

- **Key points**
  - Documented limitations: MOC stage model partial; evidence is text/reference only; no notifications; no action cancellation endpoint; no exports/pagination UI; no token revocation/MFA/rate limiting; HTTP only; English-only; not certified.
  - Conclusion: the prototype is suitable for an academic demonstration with documented limitations, not for production or regulatory use.
- **Suggested visual:** The hazard detail note "An initial assessment is required before actions. Residual risk requires every non-cancelled action to be verified..." or the "DEMO DATA" banner.
- **Presenter notes:** Close by restating the academic disclaimer.
