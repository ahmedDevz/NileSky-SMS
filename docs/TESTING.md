# Testing

## 1. Summary of verified results

Results recorded on **2026-12-10** for the current working tree:

| Check | Command | Result |
| --- | --- | --- |
| Backend automated tests | `docker compose run --rm -v "${PWD}/backend:/app" backend python -m pytest -q` | **45 passed, 1 warning in 140.40s** |
| Browser E2E | `npx playwright test` in `frontend/` | **5 passed (1.4m)** |
| TypeScript | `npx tsc --noEmit` in `frontend/` | Passes |
| Frontend production build | `docker compose build frontend` | Succeeds in the Docker Node build stage |
| Health through Nginx | `GET http://localhost:8081/api/health` | `200` |
| Health direct to backend | `GET http://localhost:8000/api/health` | `200` |

The only warning is a Starlette/anyio `BlockingPortal` deprecation warning emitted during collection; it does not affect results.

> In an earlier verification pass, the host build was blocked by a Rollup native-module restriction. During the later repository-preparation pass, `npm run build` succeeded locally; Docker image build was not run in that pass.

## 5. Repository-preparation validation

During the repository-preparation pass, `npx tsc --noEmit` passed, `npm run build` passed (Vite emitted its advisory that the main JavaScript chunk exceeds 500 kB), and `docker compose config --quiet` passed with temporary process-only placeholder values. These checks validate the frontend type/build path and Compose syntax.

Backend tests and Playwright E2E were not run in that pass. Docker Desktop was unavailable; the backend suite recreates its isolated test schema, and the E2E suite submits a report. Python syntax compilation was also unavailable because no usable host Python runtime was installed. These are not current passing test results.

---

## 2. Backend test suite

### 2.1 Location and structure

```
backend/tests/
├── conftest.py               # environment guard, schema reset, seed fixtures
├── helpers.py                # PASSWORD constant and request helpers
├── test_auth.py              # health, login, tokens, permissions, inactive users
├── test_reporting.py         # report creation, visibility, confidentiality, review
├── test_lifecycle.py         # full hazard/risk/action/acceptance/closure lifecycle
├── test_risk_and_moc.py      # matrix thresholds, criteria endpoint, MOC, finding closure
├── test_assurance.py         # SPIs, measurements, target status, audit permissions
├── test_promotion.py         # bulletin visibility, campaigns, training scoping
└── test_admin_dashboard.py   # admin rules, demo guard, audit trail, dashboard data
```

### 2.2 Isolation from development data

The test suite must never touch the development database.

- Before importing the app, `conftest.py` rewrites the database name from the provided `DATABASE_URL` to `nilesky_test`, preserving the local Compose database host and credentials.
- If no `DATABASE_URL` is set, the test suite stops with an error. Run it from the Compose backend service so it uses the configured local database credentials.
- A session fixture asserts the parsed database name is exactly `nilesky_test` before dropping and recreating the `public` schema.
- A function fixture clears application tables and seeds deterministic departments and users.

The test database is created by `infra/db/init/01-create-test-db.sql` on first volume initialization. If an existing volume predates that script, create `nilesky_test` manually once. Do not point tests at `nilesky`. The suite recreates the test schema and should only run with a disposable, isolated test database.

### 2.3 Running

From the repository root, with the stack database available:

```powershell
docker compose run --rm -v "${PWD}/backend:/app" backend python -m pytest -q
```

On Bash:

```bash
docker compose run --rm -v "$(pwd)/backend:/app" backend python -m pytest -q
```

The bind mount runs the current source and tests without rebuilding the image. Use the canonical image (`docker compose build backend`) for final verification.

### 2.4 What is covered

| Area | Cases |
| --- | --- |
| Health and authentication | Database connectivity; valid login returns token/user/permissions; wrong password rejected; protected endpoints require a bearer token; `/me` matches; inactive account cannot sign in; audit-trail access for Auditor and Compliance Manager |
| Authorization | Role permission denial; technician denials; department scoping on hazards; cross-department rejection |
| Reporting | Creation and list visibility; confidential report protection; confidential metadata redaction on linked hazards; review workflow and invalid transitions; `not_safety_related` closure |
| Lifecycle | Full report→hazard→assessment→action→verification→residual→acceptance→closure path; residual requires verified actions; action requires initial assessment; closure requires acceptance; high residual requires Accountable Manager; owner cannot verify own action; technicians update only assigned actions; hazard update/link guards |
| Risk and MOC | Project thresholds for representative scores; criteria endpoint exposes the matrix; MOC authorization requires a linked assessed hazard; full MOC workflow; audit finding requires a verified corrective action |
| Assurance | SPI creation, measurement, target status in both directions; SPIs require permission; audit creation and management permissions |
| Promotion | Draft bulletin hidden from employees until published; management permission; campaign lifecycle and date validation; training visibility scoped to the individual unless a manager |
| Administration and dashboard | Settings and non-destructive demo load refusal; user creation and self-protection; department/location creation; audit trail records/filters workflow events; dashboard uses database records |

### 2.5 Representative expected results

- Wrong password → `401`.
- Missing token → `401`.
- Technician calling an admin endpoint → `403`.
- Cross-department hazard read → `403`.
- Action creation without an initial assessment → `409`.
- Residual assessment with unverified actions → `409`.
- Closure before acceptance → `409`.
- Owner verifying own action → `403`.
- Non-AM accepting high residual risk → `403`.
- MOC authorization without an assessed linked hazard → `409`.
- Finding closure with an unverified corrective action → `409`.
- Demo-data load with operational records → `409`, with a message stating nothing was deleted.

---

## 3. Browser E2E suite

### 3.1 Location and configuration

```
frontend/e2e/sms-smoke.spec.ts
frontend/playwright.config.ts
```

- Base URL: `E2E_BASE_URL`, default `http://localhost:8081`.
- Browser: Chromium.
- Workers: 1, so state changes are predictable.
- The suite requires the Compose stack to be running and demo data to be seeded.

### 3.2 Running

```powershell
cd frontend
npx playwright install chromium
$env:DEMO_PASSWORD = (Select-String '^DEMO_PASSWORD=' ..\.env).Line.Split('=', 2)[1]
npx playwright test
```

The Playwright suite requires the private `DEMO_PASSWORD` environment variable to be set in the frontend shell and writes one fictional report to the target app. Run it against a disposable demo database, not a shared or valuable environment.

To target a different URL:

```powershell
$env:E2E_BASE_URL = "http://localhost:8081"
npx playwright test
```

### 3.3 Covered journeys

1. **Anonymous redirect** — visiting `/overview` redirects to `/login` and shows the sign-in heading.
2. **Invalid credentials** — a wrong password shows a visible “incorrect email or password” error and stays on `/login`.
3. **Governance denial** — a technician cannot see Administration or Audit Trail links, and direct visits to `/admin` and `/audit-trail` show the permission-denied screen.
4. **Module navigation** — the Accountable Manager sees the demo-mode banner and navigates Reporting, Hazards & Risks, Actions, MOC, Assurance, Promotion, Administration, and Audit Trail.
5. **Technician report submission** — a technician submits a report through the dialog and sees it in the register.

The E2E suite creates a new report on each run. It does not delete or reset data, consistent with the non-destructive guarantee.

### 3.4 Artifacts

On failure, Playwright writes traces/screenshots according to `playwright.config.ts`. Remove generated `test-results/` or `playwright-report/` only if you intentionally want to clear local artifacts; they are not application data.

---

## 4. TypeScript and frontend build

### 4.1 Type check

```powershell
cd frontend
npx tsc --noEmit
```

This is the authoritative fast feedback for frontend types. It passes on the current tree.

### 4.2 Docker production build

```powershell
docker compose build frontend
docker compose up -d frontend
```

The frontend Dockerfile:

1. uses `node:24-alpine`;
2. runs `npm ci`;
3. runs `npm run build` (TypeScript + Vite) inside the container;
4. copies `dist` into `nginx:1.27-alpine`;
5. serves the SPA and proxies `/api/` to `backend:8000`.

### 4.3 Host build limitation

Running `npm run build` directly on this Windows host fails because a native Rollup module is blocked by the environment/app-control policy. Symptoms are a native binding load error, not TypeScript errors. Use the Docker build; it is the canonical path and succeeds.

---

## 5. Manual verification checklist

Use this for a final walkthrough:

1. Start the stack and confirm `http://localhost:8081/api/health` returns `200`.
2. Sign in as `admin@nilesky.demo` with the private password configured as `DEMO_PASSWORD`; confirm the demo banner and KPI values.
3. Navigate every module and open at least one detail page per module.
4. As Safety Officer, review a submitted report and confirm classification.
5. On a hazard without an initial assessment, confirm action creation is unavailable with an explanatory message.
6. Verify a submitted-evidence action as a non-owner; confirm the action becomes verified.
7. Record a residual assessment only when all actions are verified.
8. As Safety Manager, accept medium residual risk; as Accountable Manager, accept high residual risk.
9. Close a hazard only after acceptance; confirm closure details and audit events.
10. Submit and authorize a change only with a linked assessed hazard.
11. Publish a draft bulletin and confirm employee visibility changes.
12. Confirm a technician cannot access Administration, Audit Trail, or MOC.
13. Confirm a confidential report is hidden/masked for an unauthorized user.
14. Confirm demo-data loading is refused on a non-empty database and states that nothing was deleted.

---

## 6. Troubleshooting

| Symptom | Likely cause | Resolution |
| --- | --- | --- |
| `nilesky_test` missing | Volume created before the init SQL | Create the database once manually; do not delete the volume |
| Backend tests connect to `nilesky` | `DATABASE_URL` override | Let `conftest.py` set the test URL; verify the guard assertion |
| Tests cannot connect after changing `POSTGRES_PASSWORD` | `conftest.py` uses the development default password in its test URL | Keep the default development password for tests, or update the test URL deliberately |
| Frontend 502 | Backend not ready | Wait for backend health; Nginx resolves the upstream at request time |
| Playwright cannot connect | Stack not running or wrong base URL | Start Compose; check `E2E_BASE_URL` |
| Playwright login fails | Demo data absent or password overridden | Seed demo mode; use `DEMO_PASSWORD` consistently |
| Host `npm run build` fails | Blocked Rollup native module | Use `docker compose build frontend` |
| Port 8080 in use | Existing local service | The frontend is intentionally published on 8081 |

---

## 7. What is not tested

- No frontend unit/component tests.
- No load, performance, or penetration testing.
- No cross-browser matrix; Chromium only.
- No test of file upload (not implemented).
- No test of notifications (not implemented).
- No test of token expiry/refresh/revocation (stateless 8-hour tokens; no refresh).
- No migration downgrade testing; the prototype applies forward migrations only.
- No automated accessibility audit; the UI uses semantic markup and labelled dialogs but has not been formally audited.

These gaps are documented rather than implied to be covered.
