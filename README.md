# NileSky SMS

NileSky SMS is an academic prototype of a Safety Management System (SMS) for a fictional Egyptian aviation maintenance organization. It demonstrates a controlled safety lifecycle:

> **reporting → hazard identification → risk assessment → safety action → verification → residual risk → acceptance → closure**

plus Management of Change (MOC), safety assurance, safety promotion, role-based access control, department scoping, confidential reporting, an audit trail, and demo/clean data modes.

> **Academic disclaimer.** NileSky SMS is an academic prototype developed for educational and demonstration purposes. It is not an ICAO/ECAA-certified or approved operational aviation safety management system. It is not production-ready and must not be used for real operational safety decisions. The organization, users, and records are fictional demonstration data.

## Project story

The prototype follows one connected process: a maintenance safety report is reviewed and classified, a related hazard is identified, risk is assessed, mitigation is assigned and independently verified, and residual risk is separately reassessed before acceptance and closure. Reports, hazards, and risk assessments are distinct records. Completing an action does not lower a risk score automatically; a separate reassessment is required. The action owner cannot verify their own action.

```mermaid
flowchart LR
  Browser[Browser] -->|UI and /api requests| Nginx[Nginx frontend serving React + TypeScript build]
  Nginx -->|/api reverse proxy| API[FastAPI]
  API --> ORM[SQLAlchemy]
  ORM --> DB[(PostgreSQL)]
  Migrations[Alembic migrations] --> DB
  Static[Nginx frontend container] --> Browser
```

## Demo and screenshots

The current LinkedIn product demonstration is [NileSky_SMS_LinkedIn_Demo.mp4](deliverables/video/NileSky_SMS_LinkedIn_Demo.mp4) (about 20 MB; 76 seconds, 1080p). It uses fictional demo records and on-screen captions. See the [video production report](deliverables/video/NileSky_SMS_Video_Production_Report.md) for recording and verification details. The [premium presentation](deliverables/presentation/NileSky_SMS_Presentation_Premium.pptx) and [PDF export](deliverables/presentation/NileSky_SMS_Presentation_Premium.pdf), plus the [original presentation](deliverables/presentation/NileSky_SMS_Presentation.pptx) and [PDF](deliverables/presentation/NileSky_SMS_Presentation.pdf), are also available.

![NileSky SMS dashboard — genuine application screenshot](deliverables/screenshots/01-dashboard-overview.jpg)

Additional genuine interface captures are in [`deliverables/screenshots/`](deliverables/screenshots/). The original and premium academic presentations, PDFs, editable diagrams, and brochure are in [`deliverables/`](deliverables/).

---

## Technology

| Layer | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite 6, Tailwind CSS 3, React Router, TanStack Query, Recharts, hand-written shadcn-style components |
| Backend | Python 3.12, FastAPI 0.115, SQLAlchemy 2, Pydantic 2, PyJWT, Argon2 |
| Database | PostgreSQL 16 with Alembic migrations |
| Serving | Nginx (SPA + `/api/` reverse proxy) in a multi-stage frontend image |
| Runtime | Docker Compose (backend, frontend, database) |
| Tests | Pytest + FastAPI TestClient (backend), Playwright (browser E2E) |

Python is intentionally **not** required on the host: all backend, migration, seed, and test commands run through Docker.

---

## Repository layout

```
.
├── backend/
│   ├── app/
│   │   ├── auth/               # JWT login and current-user payload
│   │   ├── users/              # users, departments, locations
│   │   ├── reporting/          # safety reports and report-hazard links
│   │   ├── hazards/            # hazard register, closure
│   │   ├── risk/               # 5x5 assessments and risk acceptance
│   │   ├── actions/            # safety actions, evidence, verification
│   │   ├── change_management/  # management of change
│   │   ├── assurance/          # SPIs, audits, findings
│   │   ├── promotion/          # bulletins, campaigns, training
│   │   ├── admin/              # users, organization, demo-data loading
│   │   ├── audit/              # system audit trail
│   │   ├── dashboard/          # live KPI aggregation
│   │   └── core/               # config, database, enums, permissions, workflow
│   ├── alembic/                # migration environment and versions
│   ├── tests/                  # Pytest suite (isolated test database)
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── pages/              # one page per module / detail view
│   │   ├── components/         # shared UI including risk matrix
│   │   ├── hooks/              # authentication context
│   │   ├── layouts/            # sidebar / top bar shell
│   │   ├── services/           # typed API client
│   │   └── types/              # shared API contracts
│   ├── e2e/                    # Playwright smoke suite
│   ├── Dockerfile
│   └── nginx.conf
├── infra/db/init/              # creates the isolated nilesky_test database
├── docs/                       # SMS Manual and design documentation
├── docker-compose.yml
└── .env.example
```

---

## Quick start (Docker Compose)

### Prerequisites and clone

- Windows 10/11 with Docker Desktop running Linux containers and Docker Compose v2.
- Git for Windows.

```powershell
git clone https://github.com/ahmedDevz/NileSky-SMS.git
Set-Location NileSky-SMS
```

### 1. Configure environment

Copy `.env.example` to `.env`. Replace every `replace-with-...` placeholder with private values before starting the stack. Use a URL-safe local database password (letters, digits, `_` and `-`) because Compose inserts it into the database URL. Generate a unique random JWT secret; never reuse or publish local credentials. Never commit `.env`.

```powershell
Copy-Item .env.example .env
notepad .env
```

Save the file with unique private values before continuing. The same steps work from an existing checkout; skip `git clone` if you already have the repository.

Key settings:

| Variable | Purpose |
| --- | --- | --- |
| `POSTGRES_DB` / `POSTGRES_USER` | Local database name and user (non-secret) |
| `POSTGRES_PASSWORD` | Private local database password |
| `SECRET_KEY` | Random private JWT signing key (at least 32 characters) |
| `SEED_MODE` | `demo` loads fictional data; `clean` creates only an initial administrator |
| `CORS_ORIGINS` | Allowed browser origins |
| `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD` | Initial administrator credentials for `clean` mode |
| `DEMO_PASSWORD` | Private password assigned to newly created demo users |

Compose requires these credentials and binds service ports to localhost. For demo logins, use one of the fictional account emails listed below and the private `DEMO_PASSWORD` you set locally. No shared password is published here. Existing seeded databases retain their current password hashes; changing `.env` does not reset existing accounts.

### 2. Start the stack

```powershell
docker compose up -d --build
```

The backend container runs `alembic upgrade head`, then the idempotent seed, then Uvicorn.

### 3. Open the application

| Service | URL |
| --- | --- |
| Frontend | <http://localhost:8081> |
| Backend API | <http://localhost:8000> |
| OpenAPI docs | <http://localhost:8000/docs> |
| Health check | <http://localhost:8081/api/health> |

Host port `8080` is intentionally not used; the frontend is published on **8081** to avoid a local conflict.

### 4. Sign in

Select a fictional demo role on the login page or enter one of the demo emails in [docs/DEMO-AND-CLEAN-MODES.md](docs/DEMO-AND-CLEAN-MODES.md). Enter the private password configured in your local `.env`. The demo accounts are not real users.

| Role | Email | Department |
| --- | --- | --- |
| Accountable Manager | `admin@nilesky.demo` | Executive Office |
| Safety Manager | `safety.manager@nilesky.demo` | Safety & Quality |
| Safety Officer | `safety.officer@nilesky.demo` | Safety & Quality |
| Maintenance Manager | `maintenance.manager@nilesky.demo` | Base Maintenance |
| Department Supervisor | `supervisor.line@nilesky.demo` | Line Maintenance |
| Compliance Manager | `compliance@nilesky.demo` | Compliance |
| Training Manager | `training@nilesky.demo` | Training |
| Technician | `technician@nilesky.demo` | Base Maintenance |
| Technician (components) | `component.tech@nilesky.demo` | Component Maintenance |
| Technician (line) | `line.tech@nilesky.demo` | Line Maintenance |
| Auditor | `auditor@nilesky.demo` | Compliance |

The login page offers role buttons that fill the fictional email; enter the private local demo password separately.

---

## Demo mode vs clean mode

The seed is **idempotent and non-destructive**:

- If any operational record already exists, the seed prints a skip message and changes nothing.
- It never deletes, truncates, or overwrites existing operational data.
- The Administration page can load demo data only when the database has **zero** operational records; otherwise the API returns `409` and states that nothing was deleted.

| Mode | What is created on first initialization |
| --- | --- |
| `demo` | 11 fictional users, 7 departments, 3 locations, 7 reports, 5 hazards, 6 safety actions, 3 change requests, 6 SPIs with measurements, 3 audits with 2 findings, 3 bulletins, 2 campaigns, 8 training records, and demonstration audit-log entries |
| `clean` | Departments, locations, and one initial Accountable Manager from `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD`; no operational records |

Choose the mode at first initialization. To evaluate the other mode without destroying data, point a separate Compose project or `DATABASE_URL` at a **new database name**; do not delete the PostgreSQL volume.

**Never run `docker compose down -v`.** The named volume `nilesky_pgdata` holds all data. See [docs/DEMO-AND-CLEAN-MODES.md](docs/DEMO-AND-CLEAN-MODES.md).

---

## Common commands

Run from the repository root.

```powershell
# Start or rebuild the stack (preserves the database volume)
docker compose up -d --build

# Rebuild one service
docker compose build backend
docker compose build frontend

# Follow logs
docker compose logs -f backend
docker compose logs -f frontend

# Health
curl.exe http://localhost:8000/api/health
curl.exe http://localhost:8081/api/health

# Apply migrations manually
docker compose exec backend alembic upgrade head

# Re-run the idempotent seed in a chosen mode
docker compose exec backend python -m app.seed --mode demo
docker compose exec backend python -m app.seed --mode clean

# Stop containers while preserving the named database volume
docker compose stop

# Backend test suite (mounted source, isolated nilesky_test database)
docker compose run --rm -v "${PWD}/backend:/app" backend python -m pytest -q

# Frontend type check
cd frontend
npx tsc --noEmit

# Browser E2E (stack must be running at http://localhost:8081)
npx playwright install chromium
$env:DEMO_PASSWORD = (Select-String '^DEMO_PASSWORD=' ..\.env).Line.Split('=', 2)[1]
npx playwright test
```

The browser E2E smoke suite creates a report in the target demo database. Run it only against a disposable/local demo database. The backend suite recreates its isolated `nilesky_test` schema; see [docs/TESTING.md](docs/TESTING.md) and ensure the configured test database is isolated before running it.

On Bash, replace `${PWD}` with `$(pwd)`.

The local production build command is `npm run build` from `frontend/`; the Docker frontend image runs the same TypeScript check and Vite production build.

---

## Modules

| Module | Capabilities |
| --- | --- |
| **Overview** | Live KPIs, six-month reporting trend, latest risk profile, SPI target summary, recent activity |
| **Safety Reporting** | Submit reports, confidential flag, categories, department/location, review and classify, link to hazards |
| **Hazards & Risks** | Hazard register, 5x5 initial and residual assessments, action tracking, formal risk acceptance, audited closure |
| **Safety Actions** | Hazard- or finding-linked actions, owners, due dates, progress, evidence, independent verification, overdue detection |
| **Management of Change** | Draft → review → authorization → implementation → post-review, with linked hazards and mandatory initial assessments |
| **Safety Assurance** | Safety performance indicators with targets and trends, audits, findings, corrective-action linkage |
| **Safety Promotion** | Bulletins, campaigns, and training records; unpublished material hidden from general users |
| **Administration** | Users, roles, departments, locations, data-mode settings, guarded demo-data loading |
| **Audit Trail** | Filterable immutable log of workflow and configuration events |

The principal safety lifecycle is **Report → Review/Classify → Hazard → Initial Risk → Mitigation Action → Evidence → Independent Verification → Residual Risk Reassessment → Authorized Risk Acceptance → Closure**. Risk thresholds are project-defined. MOC is only the implemented six-state workflow (`draft → submitted → under_review → authorized/rejected → implemented → post_review_completed`); it is not a complete nine-stage implementation.

---

## Security model

- Authentication uses signed JWTs (HS256, 8-hour default) with Argon2 password hashes.
- Authorization is enforced in the **backend** by a central permission catalogue and `require_permission(...)` dependencies.
- Department-scoped roles (Maintenance Manager, Department Supervisor, Technician) only see and act on their department’s records.
- Technicians may update only actions assigned to them and may not verify actions.
- Confidential reports are visible only to the reporter and roles holding `report:confidential`; linked-report metadata is masked for other users.
- High residual risk can be accepted only by the Accountable Manager.
- An action owner cannot verify their own action.
- The frontend hides unavailable modules and actions, but backend enforcement is authoritative.

The prototype is **not production-hardened**: there is no HTTPS termination, rate limiting, token revocation, MFA, email delivery, malware-scanned file upload, or backup automation. Local Compose settings are for development only and do not make the system suitable for shared or operational deployment.

---

## Testing

Previously documented application results, recorded **2026-12-10** (not re-run as part of this repository preparation):

- Backend: **45 passed** (`pytest`, isolated `nilesky_test` database, ~140 s).
- Browser E2E: **5 passed** (Playwright/Chromium against `http://localhost:8081`, ~84 s).
- TypeScript: `npx tsc --noEmit` passes.
- Docker images: backend and frontend build successfully; `/api/health` responds through Nginx on port 8081.

Details, coverage notes, and reproduction commands are in [docs/TESTING.md](docs/TESTING.md).

Repository-preparation checks performed in this pass: `npx tsc --noEmit` passed; `npm run build` passed with the bundle-size advisory below; `docker compose config --quiet` passed with temporary process-only placeholder values. Backend tests and Playwright E2E were not run: Docker was unavailable, the backend suite recreates the isolated test schema, and the E2E suite writes a report. Python syntax compilation was unavailable because no usable Python runtime was installed on the host.

---

## Documentation

| Document | Contents |
| --- | --- |
| [docs/SMS-MANUAL.md](docs/SMS-MANUAL.md) | Academic SMS Manual: policy, organization, risk matrix, workflows, assurance, promotion, records |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Containers, request flow, backend/frontend structure, security and configuration |
| [docs/DATA-MODEL.md](docs/DATA-MODEL.md) | Tables, relationships, enums, reference formats |
| [docs/RBAC-MATRIX.md](docs/RBAC-MATRIX.md) | Permission matrix, department scoping, confidentiality rules |
| [docs/WORKFLOWS.md](docs/WORKFLOWS.md) | State machines and transition guards for every module |
| [docs/RISK-MATRIX.md](docs/RISK-MATRIX.md) | Likelihood/severity scales, 5x5 matrix, thresholds, acceptance rules |
| [docs/API-REFERENCE.md](docs/API-REFERENCE.md) | Endpoint catalogue with permissions |
| [docs/DEMO-AND-CLEAN-MODES.md](docs/DEMO-AND-CLEAN-MODES.md) | Seed contents, idempotency, non-destructive guarantees |
| [docs/DEMO-SCRIPT.md](docs/DEMO-SCRIPT.md) | Live 12–15 minute demonstration script: modules, records, roles, expected results |
| [docs/DEMO-CHECKLIST.md](docs/DEMO-CHECKLIST.md) | Click-by-click demo checklist: health checks, logins, navigation, records, role changes, cleanup |
| [docs/DEMO-QA.md](docs/DEMO-QA.md) | Academic Q&A on SMS concepts, RBAC, risk method, modes, and limitations |
| [docs/PRESENTATION-OUTLINE.md](docs/PRESENTATION-OUTLINE.md) | 10–12 slide presentation outline with key points, visuals, and presenter notes |
| [docs/TESTING.md](docs/TESTING.md) | Test strategy, results, commands, limitations |
| [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) | Delivered features, verification evidence, known gaps |
| [DECISIONS.md](DECISIONS.md) | Architecture and safety-workflow decision log |

---

## Known limitations

- The frontend production bundle currently emits Vite's advisory that its main JavaScript chunk exceeds 500 kB after minification.
- Evidence is recorded as text plus an optional reference; there is no file upload or document store.
- No email, SMS, or push notifications; no scheduled reminders.
- No pagination beyond capped result limits; no export to PDF/Excel.
- No action-cancellation endpoint, although the `cancelled` status is modelled and respected by closure/residual rules.
- The `rejected` report status is modelled but not used by the current review endpoint.
- JWTs are stored in `localStorage`; there is no refresh token, revocation list, or MFA.
- English-only UI; no Arabic localization.
- No automated frontend unit/component tests; Playwright covers essential user journeys.
- Not a certified or production-ready SMS.
- Management of Change is a documented six-state workflow rather than a full nine-stage implementation.
