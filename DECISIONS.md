# Decision Log

This file records the main architecture, safety-workflow, and delivery decisions for the NileSky SMS prototype. Each entry states the context, the decision, and the practical consequence. Decisions are intentionally scoped to an academic prototype.

---

## D01 — Docker-first backend and database

**Context:** Python is not installed on the host, and the project must run consistently for markers and reviewers.

**Decision:** Run the backend, PostgreSQL, and frontend through Docker Compose. All Python commands (migrations, seed, tests) execute inside containers.

**Consequences:** One-command startup; no host Python dependency; slightly slower test iteration; the backend image must be rebuilt when dependencies change.

---

## D02 — One PostgreSQL service, separate test database

**Context:** Automated tests must never destroy development data.

**Decision:** Use a single `postgres:16-alpine` service with the application database `nilesky` and an isolated `nilesky_test` database created by `infra/db/init/01-create-test-db.sql`.

**Consequences:** Tests use the same server but a different database. The test suite forcibly points `DATABASE_URL` at `nilesky_test` and asserts the engine URL before destructive fixtures. The init script runs only when the data volume is first created; an existing volume requires a one-time manual creation of `nilesky_test`.

---

## D03 — Idempotent, non-destructive seeding

**Context:** Demo evaluation and clean evaluation must not risk deleting user-entered data.

**Decision:** The seed checks the operational record count first. If any operational record exists, it skips and preserves everything. Demo-data loading from the administration console is allowed only when the operational count is zero. No delete/truncate path exists in application code.

**Consequences:** Re-running the seed is safe. Switching modes in an existing database is not destructive; evaluate the other mode in a new database instead. `docker compose down -v` must never be used.

---

## D04 — Backend-authoritative authorization

**Context:** Hiding UI controls alone is not access control.

**Decision:** Define a central permission catalogue (`app/core/permissions.py`) and enforce it with FastAPI dependencies. Every mutating endpoint requires the relevant permission; read endpoints apply department and confidentiality filters. The frontend mirrors permissions only for usability.

**Consequences:** Direct API calls are subject to the same rules as the UI. Tests exercise both allowed and forbidden roles.

---

## D05 — Department scoping for operational roles

**Context:** Maintenance, line, and component staff should not browse unrelated departments’ operational records.

**Decision:** Treat Maintenance Manager, Department Supervisor, and Technician as department-scoped roles. They can create records only for their own department and see only their department’s reports, hazards, changes, and relevant actions. Technicians additionally see only actions they own or actions on hazards in their department, and may edit only actions assigned to them.

**Consequences:** Cross-department access returns `403`. Organization-wide roles (Accountable Manager, Safety Manager, Safety Officer, Compliance Manager, Training Manager, Auditor) retain broader visibility subject to module permissions.

---

## D06 — Confidential reporting protection

**Context:** Safety reporting systems must protect sensitive reports.

**Decision:** Reports may be marked confidential. A confidential report is visible only to its reporter and roles holding `report:confidential` (Accountable Manager, Safety Manager, Safety Officer). When other users view a hazard with a linked confidential report, the title and reporter are masked.

**Consequences:** Confidential reports are excluded from lists and dashboards for unauthorized users. Linked-report metadata is visibly protected rather than silently leaked.

---

## D07 — Project-defined 5×5 risk matrix

**Context:** The prototype needs a documented, defensible risk method without claiming universal regulatory values.

**Decision:** Use likelihood 1–5 × severity 1–5. Low = 1–4, Medium = 5–12, High = 15–25. Scores 13 and 14 are not reachable products. Expose the scales, thresholds, and every matrix cell through `GET /api/risk/criteria`.

**Consequences:** The matrix is consistent between backend, UI, and documentation. The SMS Manual explicitly labels the thresholds as NileSky design decisions, not ICAO/ECAA values.

---

## D08 — Explicit workflow guards instead of free status editing

**Context:** A safety workflow must prevent impossible or unsafe transitions.

**Decision:** Status changes happen only through dedicated action endpoints, each with explicit guards. There is no generic “set status” field in update schemas for reports, hazards, actions, or changes.

**Consequences:** Invalid transitions return `409` with a descriptive message. Tests cover representative invalid transitions. Workflow rules are documented in `docs/WORKFLOWS.md`.

---

## D09 — Actions must be assessed before they are created

**Context:** Mitigation actions should respond to an assessed risk, not precede it.

**Decision:** Creating a hazard-linked action requires an initial risk assessment. Actions cannot be added after risk acceptance or hazard closure.

**Consequences:** The UI hides/disable action creation until an initial assessment exists and explains why. The backend enforces the same rule with `409`.

---

## D10 — Closing actions never auto-reduces risk

**Context:** Completing a mitigation action does not prove that risk has fallen.

**Decision:** Verification of an action changes action status and, when it is the last active action, sets the hazard to `mitigation_verified`. It never edits the initial assessment. A separate residual assessment must be recorded after verification.

**Consequences:** Risk reduction is an explicit, documented judgement. Residual assessment requires at least one verified action and no unverified non-cancelled actions.

---

## D11 — High residual risk is an Accountable Manager decision

**Context:** The highest residual risk should be accepted at the accountable level.

**Decision:** Any user with `risk:accept` may accept low/medium residual risk. A high residual risk can be accepted only by the Accountable Manager.

**Consequences:** The API returns `403` for non-AM acceptance of high residual risk. The UI labels the restriction.

---

## D12 — Formal acceptance precedes closure

**Context:** Closing a hazard without an accountable acceptance decision would hide risk.

**Decision:** A hazard can be closed only from `risk_accepted`, only with a residual assessment present, and only when every action is verified or cancelled.

**Consequences:** Closure is a deliberate, audited step. The closing user, time, and notes are stored.

---

## D13 — Segregation of duties in action verification

**Context:** The person who performed an action should not be the sole verifier of its evidence.

**Decision:** Verification requires `action:verify` and rejects verification by the action owner.

**Consequences:** Safety Managers/Officers verify work; technicians and other owners submit evidence. The backend returns `403` for self-verification.

---

## D14 — MOC authorization requires assessed hazards

**Context:** A change with safety impact must be assessed before it is authorized.

**Decision:** Authorization requires at least one linked hazard, and every linked hazard must have an initial risk assessment. Hazards can be linked only while the change is draft or submitted.

**Consequences:** MOC cannot bypass the risk process. The API returns `409` naming unassessed hazards.

---

## D15 — Audit-finding closure requires verified correction

**Context:** Closing a finding without verifying its corrective action would be premature.

**Decision:** If a finding has a linked corrective action, the action must be verified before the finding can be closed.

**Consequences:** Audits, findings, and safety actions form a traceable correction loop.

---

## D16 — Text-based evidence for the prototype

**Context:** File storage introduces malware scanning, retention, and access-control complexity beyond the prototype scope.

**Decision:** Evidence is a required text summary plus an optional external reference string. No binary upload is implemented.

**Consequences:** The verification workflow is complete, but users cannot attach documents. This is explicitly listed as a limitation.

---

## D17 — Hand-written shadcn-style component layer

**Context:** The project needs a consistent, accessible UI without depending on a component generator or runtime UI framework.

**Decision:** Implement a small local component library (button, card, dialog, form fields, table, badge, toast, misc states) in the shadcn style using Tailwind and `class-variance-authority`.

**Consequences:** Full control over markup and styling; no hidden UI dependency; more code to maintain.

---

## D18 — Nginx serves the SPA and proxies the API

**Context:** The frontend container must serve both static routes and backend calls without CORS issues in the browser.

**Decision:** Use a multi-stage Node build and serve with Nginx. Nginx resolves `backend:8000` at request time via Docker DNS and proxies `/api/`.

**Consequences:** SPA deep links work. Startup ordering does not permanently pin a stale backend IP. The frontend is published on host port **8081** because 8080 conflicts locally.

---

## D19 — Demo and clean modes are first-initialization choices

**Context:** The same Compose stack must support a rich demonstration and a blank operational start.

**Decision:** `SEED_MODE` selects the first initialization behaviour. Demo mode creates fictional records; clean mode creates departments, locations, and one initial administrator. Existing databases are never changed by the seed.

**Consequences:** Evaluators should choose the mode before first startup. To compare modes safely, use a new database name or a separate Compose project; never delete the volume.

---

## D20 — Isolated browser E2E against the running stack

**Context:** API tests do not prove that the UI is wired correctly.

**Decision:** Use Playwright/Chromium against `http://localhost:8081` for essential journeys: authentication, access denial, module navigation, demo-mode visibility, and report submission.

**Consequences:** E2E requires the stack to be running and Chromium installed. The suite creates a new report per run, which is acceptable for the demo database and does not delete anything.

---

## D21 — English-first UI

**Context:** The requirement specifies an English-first interface for the academic submission.

**Decision:** All labels, messages, and documentation are in English. The data model and UI are not localized in this prototype.

**Consequences:** Arabic/RTL support would be a future enhancement, not a hidden partial feature.

---

## D22 — No git commit or push without approval

**Context:** The repository is currently uncommitted, and destructive or irreversible history operations are out of scope.

**Decision:** Do not commit, push, reset, or rewrite history unless the user explicitly asks.

**Consequences:** The working tree contains all deliverables; version-control actions remain under user control.

---

## D23 — Verification results are recorded as observed

**Context:** It is easy to overstate test success.

**Decision:** Documentation records only actual runs: 45 backend tests passed and 5 Playwright tests passed on 2026-12-10. The host Vite build limitation is recorded with its workaround rather than claimed as a success.

**Consequences:** Reviewers can reproduce the stated commands and expect the stated outcomes. Limitations remain visible.
