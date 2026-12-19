# Final Acceptance Report — NileSky SMS

**Date:** 2026-12-10\
**Scope:** Evidence-based acceptance audit of the existing NileSky SMS academic prototype\
**Environment:** Docker Compose stack, Windows host, PostgreSQL 16, FastAPI backend, React frontend served by Nginx\
**Application:** `http://localhost:8081`\
**API:** `http://localhost:8000`\
**Database:** `nilesky` on `localhost:5432`\
**Demo password:** configured locally via `DEMO_PASSWORD` (no password value is published here)

---

## 1. Verdict

**Ready for academic demonstration with documented limitations.**

- The **primary safety lifecycle** (report → review → hazard → initial risk → action → evidence → independent verification → residual risk → acceptance → closure) was exercised end-to-end against the live API and passed.
- RBAC, department scoping, confidential-report protection, the 5×5 risk matrix, action segregation of duties, Safety Assurance, demo/clean data modes, and the audit trail passed their checks.
- **No critical failure was found in the primary safety lifecycle.**
- **Management of Change is PARTIAL against the requested nine-stage lifecycle.** The implemented flow is the documented six-state flow (`draft → submitted → under_review → authorized/rejected → implemented → post_review_completed`). Impact assessment and risk assessment are captured as fields and linked-hazard assessment gates, not as separate workflow states. There is no literal “Pending Approval” or “Closed” state.
- The prototype is **not production-ready** and must not be presented as an operational or certified SMS.

---

## 2. Method and constraints

- Existing documentation and implementation were inspected before testing. Documentation claims were treated as hypotheses, not proof.
- Tests were run directly against the running API and PostgreSQL database, not only through the UI.
- Existing data was preserved. The PostgreSQL volume was not deleted, and the live database was not reset or recreated.
- Temporary audit records were clearly labelled and removed after verification by targeted SQL. No broad delete or truncate was used.
- Clean mode was verified in a separate scratch database (`nilesky_clean_audit`) so the live demo database was not altered. The scratch database was dropped afterwards.
- Test-created Playwright reports were removed by exact id/title after the run.
- No Git commit or push was performed.

---

## 3. Result summary

| Area | Result | Summary |
| --- | --- | --- |
| Safety reporting and review | **PASS** | Create, start review, classify, duplicate-review rejection, and linked-hazard creation verified |
| Hazard lifecycle | **PASS** | Initial assessment, action gating, mitigation state, residual assessment, acceptance, and closure verified |
| Risk assessment and acceptance | **PASS** | Score computation, category thresholds, residual separation, and high-risk AM-only acceptance verified |
| Safety actions | **PASS** | Assignment, progress, evidence, independent verification, owner self-verification denial, and audit events verified |
| RBAC and authentication | **PASS** | Unauthenticated, invalid-token, and forbidden-role checks returned the expected `401`/`403` |
| Department scoping | **PASS** | Cross-department detail access `403`; list results matched department scope |
| Confidential reporting | **PASS** | Unauthorised detail `403`; linked-report metadata masked |
| 5×5 risk matrix | **PASS** | All 25 likelihood/severity combinations returned the documented score and category |
| Management of Change | **PARTIAL** | Documented six-state flow passed live; requested nine-stage lifecycle is not implemented literally |
| Safety assurance | **PASS** | SPI targets, persistence, duplicate-period rejection, permissions, and audit/finding guards verified |
| Demo / clean modes | **PASS** | Demo mode and isolated clean-mode seed/API verified; demo reload guard returned `409` |
| Audit trail | **PASS** | Workflow, MOC, action, report, and SPI events recorded; access permission-gated |
| UI / UX | **PASS** with fixes | All routes loaded in Chromium without console errors; two navigation/status-display defects fixed |
| Automated verification | **PASS** | Backend `45 passed`; Playwright `5 passed`; TypeScript check and Docker build succeeded |
| Responsive / cross-browser | **NOT TESTED** | Desktop Chromium only; no physical mobile, Firefox, or WebKit run |
| Production readiness | **NOT IMPLEMENTED** | Prototype security and operational hardening are out of scope |

---

## 4. Primary safety lifecycle — live evidence

An audit-labelled report and its associated records were created through the API using demo accounts, then removed after the checks.

Observed sequence and HTTP results:

| Step | Result |
| --- | --- |
| Technician submits safety report | `201` |
| Technician views own report | `200` |
| Safety Officer starts review | `200` |
| Safety Officer classifies as hazard indication | `200` |
| Duplicate review of the same report | `409` |
| Safety Officer creates a hazard linked to the report | `201` |
| Action creation before initial assessment | `409` |
| Likelihood `0` | `422` |
| Severity `6` | `422` |
| Rationale shorter than 10 characters | `422` |
| Initial assessment at L4 × S3 | `201`, score `12`, category `medium` |
| Premature residual assessment before evidence/verification | `409` |
| Action created after initial assessment | `201` |
| Assigned technician updates progress to 50% | `200` |
| Technician submits evidence | `200` |
| Technician attempts verification | `403` |
| Safety Manager independently verifies | `200` |
| Hazard state after verification | `mitigation_verified` |
| Initial risk after verification | unchanged at `12` / `medium` |
| Residual risk after verification, before residual assessment | absent |
| Closure before risk acceptance | `409` |
| Residual assessment at L2 × S3 | `201`, score `6`, category `medium` |
| Assessment history | exactly two rows: initial `12`, residual `6` |
| Safety Manager accepts medium residual risk | `200` |
| Hazard closure after acceptance | `200` |
| Report detail back-link to hazard | present |

The initial assessment remained intact. Verification did not silently lower the recorded risk, and residual risk was stored as a separate assessment row.

### High-risk governance

- Initial L5 × S5 = `25`, category `high`.
- Safety Manager attempted to accept the high residual risk: `403`.
- Accountable Manager accepted it: `200`.
- Hazard closure then succeeded: `200`.

---

## 5. RBAC and security checks

### 5.1 Authentication

| Check | Result |
| --- | --- |
| Request with no token | `401` |
| Login with wrong password | `401` |
| Request with invalid bearer token | `401` |
| All 11 demo accounts log in | Passed |

Demo accounts and roles:

- `admin@nilesky.demo` — Accountable Manager
- `safety.manager@nilesky.demo` — Safety Manager
- `safety.officer@nilesky.demo` — Safety Officer
- `maintenance.manager@nilesky.demo` — Maintenance Manager
- `supervisor.line@nilesky.demo` — Department Supervisor
- `compliance@nilesky.demo` — Compliance Manager
- `training@nilesky.demo` — Training Manager
- `technician@nilesky.demo` — Technician
- `component.tech@nilesky.demo` — Technician
- `line.tech@nilesky.demo` — Technician
- `auditor@nilesky.demo` — Auditor

### 5.2 Forbidden actions

| Attempt | Result |
| --- | --- |
| Technician reads `/api/admin/users` | `403` |
| Technician reads `/api/audit-log` | `403` |
| Technician reads `/api/changes` | `403` |
| Technician creates a hazard | `403` |
| Auditor creates a hazard | `403` |
| Auditor reads `/api/audit-log` | `200` (expected for auditor) |
| Compliance Manager reads `/api/audit-log` | `200` (expected) |
| Safety Officer reads `/api/audit-log` | `403` |
| Safety Officer accepts risk | `403` |
| Technician accepts risk | `403` |
| Technician verifies an action | `403` |
| Technician reviews a report | `403` |
| Technician closes a hazard | `403` |
| Action owner (Safety Officer) verifies own action | `403` |

### 5.3 Department scoping

| Check | Result |
| --- | --- |
| Component technician requests a Base Maintenance hazard | `403` |
| Maintenance Manager requests a Component Maintenance hazard | `403` |
| Component technician hazard list | 1 record |
| Maintenance Manager hazard list | 3 records |
| Department Supervisor hazard list | 1 record |

### 5.4 Confidential reports

- The confidential report was not visible to an unauthorised technician or auditor (`403` on detail).
- The Safety Officer with `report:confidential` could read it (`200`).
- On a hazard page, unauthorised viewers saw the linked confidential report as `Confidential report` with reporter `Protected`, while the authorised viewer saw the real title and reporter.

---

## 6. 5×5 risk matrix

`GET /api/risk/criteria` returned 25 cells. Every cell satisfied:

```text
risk_score = likelihood × severity
```

Category distribution:

- Low: 8 cells
- Medium: 11 cells
- High: 6 cells

Thresholds matched `docs/RISK-MATRIX.md`:

- Low: 1–4
- Medium: 5–12
- High: 15–25

Boundary checks observed:

- L1 × S4 = 4 → Low
- L1 × S5 = 5 → Medium
- L3 × S4 = 12 → Medium
- L3 × S5 = 15 → High
- L5 × S5 = 25 → High

The score gap at 13–14 is documented and cannot be produced by integer inputs from 1–5.

---

## 7. Management of Change

### 7.1 Live checks

| Step | Result |
| --- | --- |
| Create draft MOC | `201` |
| Edit draft | `200` |
| Implement while draft | `409` |
| Submit | `200` |
| Edit after submission | `409` |
| Authorise without a linked assessed hazard | `409` |
| Link an assessed hazard while submitted | `200` |
| Start review | `200` |
| Authorise | `200` |
| Duplicate authorisation | `409` |
| Implement | `200` |
| Complete post-implementation review | `200` |
| Technician access to change register | `403` |
| Audit trail for the change request | MOC events recorded |

Final recorded state: `post_review_completed`, authorised by the Safety Manager, linked hazard assessed, post-review date set.

### 7.2 Acceptance classification

**PARTIAL.**

The implemented flow is:

```text
draft → submitted → under_review → authorized / rejected → implemented → post_review_completed
```

The requested nine-stage model was:

```text
Draft → Submitted → Impact Assessment → Risk Assessment → Pending Approval
→ Approved → Implementing → Post-Implementation Review → Closed
```

The implementation captures affected areas and safety impact as fields and requires linked hazards to have an initial risk assessment before authorisation. It does not model Impact Assessment, Risk Assessment, Pending Approval, or Closed as separate workflow states. This is a documented simplification in `docs/WORKFLOWS.md`, not a hidden failure, but it is a partial match to the requested lifecycle.

---

## 8. Safety assurance

Live SPI checks:

| Check | Result |
| --- | --- |
| Six seed SPIs returned | Passed |
| Existing target statuses | 3 on target, 3 off target |
| Temporary SPI created | `201`, initial `target_status=no_target` |
| First measurement `3.5` against target `2.0` / lower-is-better | `201`, `off_target` |
| Second measurement `1.75` | `201`, `on_target`, two measurements persisted |
| Duplicate period | `409` |
| Measurement persistence after reload | two measurements, latest `1.75`, `on_target` |
| Technician creates SPI | `403` |

The temporary SPI and its measurements were deleted after verification.

Audit and finding guards are covered by the passing backend suite:

- `test_audit_finding_requires_verified_corrective_action`
  - finding closure before corrective-action verification → `409`
  - finding closes automatically after corrective action verification
- completed-audit reopen → `409`

Existing audit data remained unchanged: two completed audits and one planned audit; two open findings.

---

## 9. Demo and clean modes

### Demo mode (live database)

| Check | Result |
| --- | --- |
| `data_mode` | `demo` |
| Operational records | 43 |
| Demo records | 43 |
| Demo users | 11 |
| Demo-data reload on non-empty database | `409` |
| Reload guard message | Refusal; nothing deleted |

### Clean mode (isolated scratch database)

A separate `nilesky_clean_audit` database was created, migrated, and seeded with `--mode clean`.

| Check | Result |
| --- | --- |
| Users | 1 |
| Admin email | `admin@nilesky.local` |
| Admin role | `accountable_manager` |
| Admin is demo account | No |
| Admin password `[configured locally via INITIAL_ADMIN_PASSWORD]` | Verified |
| Operational records | 0 |
| `data_mode` | `clean` |

The scratch database was dropped after verification. Only `nilesky` and `nilesky_test` remain.

**Clean-mode UI presentation was not tested** because the live demo database was deliberately not switched to clean mode. Clean-mode seed and API behaviour are verified.

---

## 10. UI / UX inspection

Routes inspected in Chromium:

```text
/overview
/reports
/reports/1
/hazards
/hazards/1
/actions
/actions/1
/changes
/changes/1
/assurance
/promotion
/admin
/audit-trail
```

Observed:

- All module and detail routes loaded.
- No browser console errors were recorded.
- Demo-mode banner was present in the loaded demo state.
- An unauthorised role saw the expected access-restricted page rather than application data.
- Loading state was observed for a detail page before data arrived.
- Forms and status controls are backed by API mutations; no inert placeholder actions were found.
- No hard-coded mock operational records were found in the frontend.
- Dashboard values were database-driven and changed with role/data scope.

### Defects found and fixed

1. **False “Clean mode” badge during load**
   - Cause: an undefined dashboard response was treated as clean mode.
   - Effect: the header could briefly claim “Clean mode” while demo data was loading.
   - Fix: the header now renders no mode badge until the mode is known.
   - File: `frontend/src/layouts/app-layout.tsx`.

2. **Misleading Administration navigation**
   - Cause: the Administration link was shown to any role with `auditlog:read`, but the `/admin` route requires `user:manage`.
   - Effect: the Safety Manager and Auditor could see an Administration link that opened an access-restricted page.
   - Fix: Administration and Audit Trail links are now filtered independently by their actual permissions.
   - File: `frontend/src/layouts/app-layout.tsx`.

After the fixes:

- Safety Manager navigation: Overview, Safety Reporting, Hazards & Risks, Safety Actions, Management of Change, Safety Assurance, Safety Promotion, Audit trail.
- Accountable Manager navigation additionally includes Administration.
- Technician navigation excludes both Administration and Audit trail.

Both fixes were rebuilt into the Docker frontend image and re-tested with Playwright.

### Not tested

- Physical mobile devices and responsive breakpoints.
- Firefox and WebKit.
- Screen-reader and full accessibility audit.
- Clean-mode UI presentation.

---

## 11. Automated verification and build results

### Backend tests

Command:

```powershell
docker compose run --rm -v "${PWD}/backend:/app" backend python -m pytest -q
```

Result:

```text
45 passed, 1 warning in 149.73s (0:02:29)
```

Warning: Starlette `anyio.abc.BlockingPortal` deprecation warning. Not a test failure.

### Playwright browser tests

Command, from `frontend/`:

```powershell
npx playwright test
```

Result:

```text
5 passed (1.1m)
```

Covered:

1. Anonymous visitor redirected to sign-in.
2. Invalid credentials rejected with a visible error.
3. Technician cannot reach Administration or Audit Trail by direct URL.
4. Accountable Manager sees demo mode and navigates every module.
5. Technician submits a report and sees it in the register.

### TypeScript check

Command, from `frontend/`:

```powershell
npx tsc --noEmit
```

Result: exit code `0`.

### Docker frontend build

Command:

```powershell
docker compose build frontend
```

Result: successful multi-stage Node build and Nginx image build.

Non-failing warning: Vite reported a bundle larger than 500 kB (`index-*.js` about 866.79 kB, 232.35 kB gzip). This is a performance note, not a build failure.

### Health checks

| Endpoint | Result |
| --- | --- |
| `http://localhost:8000/api/health` | `200` |
| `http://localhost:8081/api/health` | `200` through Nginx |

### Services

```text
backend    Up
db         Up (healthy)
frontend   Up
```

---

## 12. Data preservation and cleanup

- No Docker volume was deleted.
- The live `nilesky` database was not reset, recreated, or wiped.
- No destructive Git command, commit, or push was performed.
- Audit-created records were labelled `AUDIT ACCEPTANCE TEST ...` or `AUD...` and removed by targeted SQL.
- The following temporary audit objects were removed after verification:
  - report, hazard, action, risk assessments, risk acceptances, report-hazard links
  - change request and change-hazard links
  - temporary SPI and measurements
  - associated audit-log entries
- Playwright smoke reports created during verification were removed by exact title/id after the run.
- The `nilesky_clean_audit` scratch database was dropped.

Final live database state:

```text
data_mode            demo
operational records  43
demo records         43
demo users           11
reports              7
hazards              5
actions              6
change requests      3
SPIs                 6
audits               3
findings             2
bulletins            3
campaigns            2
training records     8
```

Final leftover scan:

```text
AUDIT* reports/hazards/actions/changes = 0
AUD* SPIs                              = 0
E2E smoke reports                      = 0
scratch databases                      = 0
```

---

## 13. Remaining limitations

These are disclosed limitations, not hidden test failures:

1. **MOC stage model is partial** against the requested nine-stage lifecycle.
2. Evidence is a text summary plus optional external reference; there is no file upload.
3. No notifications, reminders, or email/SMS delivery.
4. No action-cancellation endpoint, although `cancelled` is modelled and honoured by residual/closure rules.
5. No pagination UI, exports (PDF/Excel/CSV), or bulk operations.
6. No token revocation, refresh-token rotation, MFA, account lockout, or login rate limiting.
7. JWT is stored in `localStorage`; the prototype is HTTP-only and development-configured.
8. No HTTPS or production reverse-proxy hardening.
9. No Arabic localization or RTL support.
10. No frontend unit/component tests; Playwright covers essential journeys.
11. Responsive/mobile and cross-browser behaviour were not tested.
12. The system is an academic prototype and is not certified or approved for operational use.

---

## 14. Recommendation

The prototype is suitable for an academic demonstration of the primary SMS safety lifecycle, role-based governance, risk assessment, action verification, and assurance concepts, provided the MOC stage-model limitation and the listed out-of-scope features are stated openly.

It should **not** be described as fully compliant with a nine-stage MOC lifecycle or as production-ready. Before any real deployment, complete the MOC workflow model and address the security, evidence-storage, notification, export, accessibility, and operational-hardening gaps above.

---

## 15. Exact commands used for the final checks

```powershell
# Backend suite
docker compose run --rm -v "${PWD}/backend:/app" backend python -m pytest -q

# TypeScript
cd frontend
npx tsc --noEmit

# Production frontend build
cd ..
docker compose build frontend
docker compose up -d frontend

# Browser E2E
cd frontend
npx playwright test

# Health
Invoke-WebRequest http://localhost:8000/api/health -UseBasicParsing
Invoke-WebRequest http://localhost:8081/api/health -UseBasicParsing
```

Database cleanup and verification used targeted `psql` statements inside `docker compose exec -T db`, limited to the audit-labelled ids or titles created during this audit.
