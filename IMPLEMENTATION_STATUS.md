# Implementation Status

**Project:** NileSky SMS academic prototype
**Last updated:** 2026-12-10
**Overall state:** Backend, frontend, database, documentation, and automated verification are implemented. The Docker Compose stack is runnable. A final acceptance audit was completed on 2026-12-10: the primary safety lifecycle, RBAC, risk matrix, actions, assurance, and data modes passed live verification; two minor frontend defects were fixed. Management of Change is **partial against the requested nine-stage lifecycle** because the implementation uses the simplified six-state flow documented in `docs/WORKFLOWS.md`. The prototype is suitable for academic demonstration with the limitations in `docs/FINAL_ACCEPTANCE_REPORT.md`, not for production. No git commit or push has been made.

Legend: **Done** = implemented and verified; **Partial** = implemented with a documented limitation; **Not implemented** = intentionally out of scope.

---

## 1. Delivery summary

| Area | Status | Evidence |
| --- | --- | --- |
| PostgreSQL schema + Alembic migration | Done | `alembic upgrade head` succeeds in Docker; revision `eb3fa84c936f` |
| Idempotent demo/clean seed | Done | Re-running the seed skips without modifying existing operational records |
| JWT authentication | Done | Login and `/api/auth/me` exercised by the test suite and browser |
| Backend RBAC + department scoping | Done | Central permission catalogue; tests cover forbidden roles and cross-department access |
| Confidential reporting protection | Done | List/detail filtering and masked linked-report metadata |
| Safety reporting + review | Done | Create, list, detail, start review, classify; tested |
| Hazard register + closure | Done | Create/update/link/close with workflow guards; tested |
| 5x5 risk assessment | Done | Initial and residual assessments, thresholds, documented matrix endpoint; tested |
| Risk acceptance | Done | Residual-only acceptance; high residual restricted to Accountable Manager; tested |
| Safety actions + verification | Done | Progress, evidence, independent verification/rejection; owner cannot verify own action; tested |
| Management of Change | Partial | Implemented documented draft → submit → review → authorize/reject → implement → post-review flow with a linked-hazard assessment gate; **not** the requested nine-stage Impact Assessment / Risk Assessment / Pending Approval / Closed model. See final report. |
| Safety assurance | Done | SPIs + measurements, audits, findings, corrective-action closure gate; tested |
| Safety promotion | Done | Bulletins, campaigns, training with visibility rules; tested |
| Administration | Done | Users, roles, departments, locations, settings, guarded demo-data loading; tested |
| Audit trail | Done | Filterable append-only log; permission-gated; tested |
| Dashboard | Done | DB-driven KPIs, trend, risk distribution, SPI summary, recent activity |
| React frontend | Done | All module pages, detail views, dialogs, guards, responsive layout, loading/error/empty states |
| Nginx SPA + API proxy | Done | `http://localhost:8081/api/health` returns 200 through the proxy |
| Backend automated tests | Done | **45 passed** on 2026-12-10 |
| Browser E2E tests | Done | **5 passed** on 2026-12-10 |
| TypeScript check | Done | `npx tsc --noEmit` passes |
| Docker frontend build | Done | Multi-stage Node build + Nginx image builds successfully |
| Documentation set | Done | README, SMS Manual, architecture, data model, RBAC, workflows, risk matrix, API, modes, testing, this file, decisions |

---

## 2. Module-by-module detail

### 2.1 Safety reporting

- Submit reports with title, description, category, department, optional location, and confidentiality flag.
- Department-scoped users may submit only for their own department.
- Reviewers with `report:review` can start review and classify as hazard indication, safety concern, or not safety related.
- `not_safety_related` closes the report; other dispositions move it to `classified`.
- Reports can be linked to hazards during hazard creation or from the hazard detail page.
- Confidential reports are hidden or masked unless the viewer is the reporter or holds `report:confidential`.

### 2.2 Hazards and risk

- Hazard creation from scratch or from accessible reports.
- Initial risk assessment (likelihood × severity, 5×5) required before mitigation actions.
- Safety actions move the hazard to `mitigation_in_progress`; verification of the last active action moves it to `mitigation_verified`.
- Residual assessment is allowed only during mitigation and requires at least one verified action and no unverified non-cancelled actions.
- Residual assessment records a new risk score/category; **closing actions never automatically lowers the recorded risk**.
- Formal acceptance is possible only from `residual_assessed`.
- High residual risk acceptance is restricted to the Accountable Manager.
- Closure is possible only from `risk_accepted`, with a residual assessment present and every action verified or cancelled.
- Closure records the closing user, timestamp, and notes, and writes an audit entry.

### 2.3 Safety actions

- Actions must link to a hazard or an audit finding.
- Hazard-linked actions require an initial risk assessment and cannot be added after risk acceptance or closure.
- Owners, due dates, and action types (mitigation, corrective, preventive) are recorded.
- Owners (including technicians assigned to the action) can update progress and submit evidence.
- Evidence submission sets progress to 100% and status to `evidence_submitted`.
- Verification requires `action:verify`, submitted evidence, and a verifier who is not the owner.
- A rejected verification returns the action to `in_progress`.
- Verifying the final active action moves its hazard to `mitigation_verified`.
- Verifying a finding-linked corrective action closes the finding.

### 2.4 Management of change

- Change requests capture type, affected areas, safety impact, department, and linked hazards.
- Only draft requests can be edited.
- Hazards can be linked while draft or submitted.
- Authorization requires at least one linked hazard and an initial risk assessment for every linked hazard.
- Authorization can approve or reject; implementation requires authorization; post-review requires implementation.
- Department-scoped users see only their department’s changes.

### 2.5 Safety assurance

- SPIs define code, definition, formula, unit, data source, frequency, owner, target, and direction.
- Measurements are unique per indicator and period; target status is computed from direction and target.
- Audits are planned, progressed, completed, and cannot be reopened once completed.
- Findings carry severity and status; closing a finding with a linked corrective action requires that action to be verified.

### 2.6 Safety promotion

- Bulletins can be draft or published; non-managers see published bulletins only.
- Campaigns are visible to all authenticated users; management requires `promotion:manage`.
- Training records are visible to managers and to the individual user; management requires `promotion:manage`.

### 2.7 Administration and audit

- User creation/update with role and department; self-deactivation and self-role-change are blocked.
- Department and location creation with duplicate protection.
- Settings report data mode, operational/demo counts, and demo availability.
- Demo-data loading is refused unless the operational record count is zero; the refusal states that nothing was deleted.
- The audit trail records authentication-independent workflow events, configuration changes, verification decisions, and demo-data loading.
- Audit-log reading requires `auditlog:read`.

---

## 3. Verification evidence

### 3.1 Backend tests

Command:

```powershell
docker compose run --rm -v "${PWD}/backend:/app" backend python -m pytest -q
```

Result on 2026-12-10:

```
45 passed, 1 warning in 149.73s (0:02:29)
```

Coverage areas:

- Authentication success/failure/inactive account.
- Permission denial and department scoping.
- Confidential report visibility.
- Report lifecycle and invalid transitions.
- Hazard/risk/action lifecycle, including residual and closure gates.
- Segregation of duties on action verification.
- MOC authorization requirements and linked-hazard assessment checks.
- SPI, audit, and finding rules.
- Promotion visibility rules.
- Admin user/organization rules, dashboard data, and audit-trail access.

The suite uses the dedicated `nilesky_test` database and refuses to run its destructive schema setup unless the engine URL contains `nilesky_test`.

### 3.2 Browser E2E tests

Command (from `frontend/`, with the stack running):

```powershell
npx playwright install chromium
npx playwright test
```

Result on 2026-12-10:

```
5 passed (1.4m)
```

Covered journeys:

1. Anonymous visitor is redirected to sign-in.
2. Invalid credentials show an error.
3. Technician cannot open Administration or Audit Trail by direct URL, and those nav links are absent.
4. Accountable Manager sees demo mode and navigates every module.
5. Technician submits a safety report and sees it in the register.

### 3.3 Build and serving checks

- `GET http://localhost:8000/api/health` → 200.
- `GET http://localhost:8081/api/health` → 200 through Nginx.
- `docker compose build frontend` → success.
- `npx tsc --noEmit` in `frontend/` → success.
- Docker Compose services `db`, `backend`, `frontend` run together.
- Demo login verified through both the API and the browser.

### 3.4 Known environment limitation

On this host, `npm run build` fails because the Rollup native module is blocked by the environment. This is an environment restriction, not an application type error:

- `npx tsc --noEmit` passes.
- The same build command succeeds inside the Node-based Docker build stage.
- `docker compose build frontend` is the canonical build path.

---

## 4. Known gaps and limitations

| Item | Status | Notes |
| --- | --- | --- |
| Evidence file uploads | Not implemented | Text summary plus optional external reference only |
| Notifications / reminders | Not implemented | No email, SMS, or push |
| Action cancellation endpoint | Not implemented | `cancelled` status is modelled and honoured by residual/closure rules, but no API/UI action cancels an action |
| Report `rejected` status | Partial | Enum exists; current review endpoint does not set it |
| Pagination | Partial | List endpoints accept a capped `limit`; no cursor/page UI |
| Exports | Not implemented | No PDF/Excel/CSV export |
| Token revocation / refresh / MFA | Not implemented | 8-hour JWT in `localStorage` |
| HTTPS / reverse-proxy hardening | Not implemented | Local HTTP development stack |
| Rate limiting / lockout | Not implemented | Login is not rate-limited in the prototype |
| Arabic localization | Not implemented | English-first UI as required |
| Frontend unit tests | Not implemented | Playwright E2E covers essential journeys |
| MOC stage model | Partial | Six-state documented flow instead of the requested nine-stage lifecycle; impact/risk are captured as fields and linked-hazard gates rather than separate workflow states |
| Responsive / mobile verification | Not tested | Desktop Chromium verified; no physical mobile, Firefox, or WebKit run |
| Clean-mode UI presentation | Not tested | Clean seed and API verified in an isolated scratch database; the live demo database was not switched to clean UI |
| Production readiness | Not implemented | Academic prototype; not certified |

---

## 5. Repository / process state

- No git commit or push has been created.
- `.env` is local and ignored; `.env.example` is provided.
- PostgreSQL data lives in the named volume `nilesky_pgdata`; it must not be deleted.
- No destructive Docker command (`down -v`, volume removal) has been used.
- The seed and demo-data loader are non-destructive and idempotent.

---

## 6. Final acceptance audit (2026-12-10)

Full report: [`docs/FINAL_ACCEPTANCE_REPORT.md`](docs/FINAL_ACCEPTANCE_REPORT.md).

**Verdict:** Ready for academic demonstration with documented limitations. The primary safety lifecycle has no critical failure. The prototype is not production-ready.

| Area | Result | Verified evidence |
| --- | --- | --- |
| Primary safety lifecycle | **PASS** | Live API: submit report `201` → start review `200` → classify `200` → duplicate review `409` → linked hazard `201` → action before assessment `409` → initial assessment `201` (L4×S3 = 12 medium) → premature residual `409` → progress `200` → evidence `200` → owner/technician self-verification `403` → independent verification `200` → closure before acceptance `409` → residual assessment `201` (L2×S3 = 6 medium) → acceptance `200` → closure `200`; initial assessment remained `12` and residual was a separate row |
| High-risk governance | **PASS** | Initial L5×S5 = 25 high; Safety Manager high-residual acceptance `403`; Accountable Manager acceptance `200`; closure `200` |
| RBAC and authentication | **PASS** | No token / wrong password / invalid token = `401`; technician administration, audit trail, MOC, hazard creation, review, verification, closure, and risk acceptance = `403`; auditor/compliance audit log = `200`; Safety Officer audit log and acceptance = `403` |
| Department scoping | **PASS** | Component technician cross-department hazard `403`; Maintenance Manager cross-department hazard `403`; scoped hazard lists returned 1 / 3 / 1 records as expected |
| Confidential reports | **PASS** | Technician and auditor report detail `403`; Safety Officer `200`; linked-report metadata masked as “Confidential report” / “Protected” for unauthorised viewers |
| 5×5 risk matrix | **PASS** | `/api/risk/criteria` returned 25 cells, every `risk_score = likelihood × severity`; category counts low 8, medium 11, high 6; thresholds match `docs/RISK-MATRIX.md` (low 1–4, medium 5–12, high 15–25) |
| Safety actions | **PASS** | Assignment, progress, evidence, independent verification, owner-self-verification denial, due-date/overdue KPI, and audit events verified; initial risk never changed on verification |
| Management of Change | **PARTIAL** | Live flow passed: draft `201`, edit `200`, edit after submit `409`, implement before authorization `409`, authorization without assessed linked hazard `409`, submit/review/authorize/implement/post-review `200`, duplicate authorization `409`, technician access `403`. **However**, this is the documented six-state flow, not the requested nine-stage Impact Assessment / Risk Assessment / Pending Approval / Closed model |
| Safety assurance | **PASS** | Six seed SPIs; target calculation 3 on / 3 off; temporary SPI creation, measurements, duplicate-period `409`, persistence, and permission denial verified. Audit/finding closure and completed-audit reopen guards are covered by the passing backend suite |
| Demo / clean modes | **PASS** | Demo mode: data_mode `demo`, 43 operational records, 11 demo users; demo-data reload on non-empty DB `409`; clean mode verified in an isolated scratch DB: 1 admin, 0 operational records, `data_mode=clean`; scratch DB dropped |
| Audit trail | **PASS** | Hazard, report, action, MOC, and SPI workflow events recorded; audit-log reading permission-gated |
| UI / UX | **PASS** with fixes | All module and detail routes loaded in Chromium with no console errors; loading and permission-denied states observed. Two defects fixed: transient false “Clean mode” badge while the dashboard summary loaded; Administration nav link shown to roles with audit-log access but no user-management permission |
| Automated tests | **PASS** | Backend `45 passed, 1 warning in 149.73s`; Playwright `5 passed (1.1m)`; `npx tsc --noEmit` exit 0; `docker compose build frontend` success; backend and proxy health `200`/`200` |
| Responsive / cross-browser | **NOT TESTED** | Desktop Chromium only; no physical mobile, Firefox, or WebKit run |

### 6.1 Defects fixed during the audit

1. **False “Clean mode” badge during load.** The header treated an undefined dashboard response as clean mode. It now renders no mode badge until the mode is known. File: `frontend/src/layouts/app-layout.tsx`.
2. **Misleading Administration navigation.** Roles with `auditlog:read` but without `user:manage` saw an Administration link that opened an access-restricted page. Administration and Audit Trail links are now filtered independently. File: `frontend/src/layouts/app-layout.tsx`.

Both fixes were rebuilt into the Docker frontend image and re-verified with the full Playwright suite.

### 6.2 Data preservation and cleanup

- The live demo database was not reset, recreated, or wiped; the `nilesky_pgdata` volume was not removed.
- Temporary audit records were clearly labelled and removed by targeted SQL after verification: reports, hazards, actions, risk assessments, acceptances, report-hazard links, change request, links, SPI, measurements, and associated audit-log entries.
- Playwright smoke reports created during verification were also removed by exact title/id after the run.
- Final database state returned to the seeded demo baseline: 7 reports, 5 hazards, 6 actions, 3 changes, 6 SPIs, 3 audits, 2 findings, 3 bulletins, 2 campaigns, 8 training records; `data_mode=demo`, 43 operational records, 11 demo users.
- The temporary `nilesky_clean_audit` database was dropped; only `nilesky` and `nilesky_test` remain.

### 6.3 Remaining limitations

- MOC does not implement the requested nine-stage workflow literally; it uses the documented six-state flow.
- Evidence is text/reference only; no file uploads.
- No notifications, reminders, action-cancellation endpoint, pagination UI, exports, token revocation/refresh, MFA, rate limiting, HTTPS, Arabic localization, or frontend unit tests.
- Not production-ready and not certified.

---

## 7. Recommended next steps (post-prototype)

1. Add file storage for action evidence and audit attachments.
2. Add notification delivery for assignments, due dates, and review queues.
3. Add an explicit action-cancellation workflow with justification and audit logging.
4. Add pagination and export for large registers.
5. Add refresh-token rotation, revocation, MFA, and login throttling.
6. Add Arabic localization and RTL support if the deployment requires it.
7. Add frontend component tests and expand Playwright coverage to complete cross-role workflows.
8. Perform a security review and penetration test before any real deployment.
