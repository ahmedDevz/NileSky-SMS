# Architecture

## 1. System context

NileSky SMS is a three-container application:

```
┌──────────────────────────────────────────────────────────────────────┐
│                         Docker Compose network                       │
│                                                                      │
│   ┌────────────────────┐        /api/*        ┌──────────────────┐   │
│   │     frontend       │ ───────────────────▶ │     backend      │   │
│   │  Nginx + React SPA │                      │ FastAPI + Uvicorn│   │
│   │  host port 8081    │ ◀─────────────────── │  port 8000       │   │
│   └────────────────────┘      JSON / JWT      └────────┬─────────┘   │
│                                                        │ SQLAlchemy  │
│                                                        ▼             │
│                                               ┌──────────────────┐   │
│                                               │        db        │   │
│                                               │ PostgreSQL 16    │   │
│                                               │ port 5432        │   │
│                                               └──────────────────┘   │
│                                                        │             │
│                                          named volume nilesky_pgdata│
└──────────────────────────────────────────────────────────────────────┘
```

- The browser only talks to the frontend origin (`http://localhost:8081`).
- Nginx serves static assets and proxies `/api/` to `backend:8000`, so the browser does not make cross-origin API calls in the Compose deployment.
- CORS is still configured for direct API use and for Vite development (`5173`, `8080`, `8081`).
- PostgreSQL data persists in the named volume `nilesky_pgdata`.

---

## 2. Containers and ports

| Service | Image / build | Container port | Host port | Notes |
| --- | --- | --- | --- | --- |
| `db` | `postgres:16-alpine` | 5432 | 5432 | Health-checked with `pg_isready`; init SQL creates `nilesky_test` |
| `backend` | `./backend/Dockerfile` | 8000 | 8000 | Runs migrations, seed, then Uvicorn |
| `frontend` | `./frontend/Dockerfile` | 80 | **8081** | Nginx serves the built SPA and proxies `/api/` |

The backend startup command is:

```sh
alembic upgrade head &&
python -m app.seed --mode "$SEED_MODE" &&
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

`depends_on` waits for the database health check, so migrations run only after PostgreSQL is ready.

### Nginx DNS behaviour

The frontend proxy does not resolve `backend` once at startup. It uses Docker’s embedded DNS resolver and a variable upstream:

```nginx
location /api/ {
    resolver 127.0.0.11 valid=10s ipv6=off;
    set $backend_upstream backend:8000;
    proxy_pass http://$backend_upstream;
    ...
}
```

This avoids 502 responses caused by a stale backend IP after a container restart.

### SPA routing

```nginx
location / {
    try_files $uri $uri/ /index.html;
}
```

Deep links such as `/hazards/12` are served by the React Router application.

---

## 3. Backend structure

```
backend/
├── app/
│   ├── core/
│   │   ├── config.py        # pydantic-settings configuration
│   │   ├── database.py      # engine, session factory, Base, get_db
│   │   ├── deps.py          # current user, permissions, department scope
│   │   ├── enums.py         # roles, statuses, categories, risk thresholds
│   │   ├── models.py        # AppSetting (data mode)
│   │   ├── permissions.py   # permission catalogue and role mapping
│   │   ├── references.py    # human-readable reference assignment
│   │   ├── security.py      # Argon2 hashing and JWT create/decode
│   │   └── workflow.py      # status guard helpers
│   ├── auth/                # login and token response
│   ├── users/               # department, location, user models and org reads
│   ├── reporting/           # safety reports, report-hazard links, review
│   ├── hazards/             # hazard register, detail serialization, closure
│   ├── risk/                # 5x5 criteria, assessments, acceptance
│   ├── actions/             # safety actions, evidence, verification
│   ├── change_management/   # MOC workflow and hazard links
│   ├── assurance/           # SPIs, measurements, audits, findings
│   ├── promotion/           # bulletins, campaigns, training
│   ├── admin/               # user/org administration, demo-data loading
│   ├── audit/               # audit log model, writer, read endpoint
│   ├── dashboard/           # KPI and trend aggregation
│   ├── seed.py              # idempotent demo/clean initialization
│   └── main.py              # FastAPI app, CORS, router registration, health
├── alembic/                 # migration environment and initial schema
├── tests/                   # isolated Pytest suite
├── requirements.txt
└── Dockerfile
```

### Request pipeline

1. Uvicorn receives the request.
2. CORS middleware applies for browser origins.
3. FastAPI resolves dependencies:
   - `get_db` opens a SQLAlchemy session.
   - `get_current_user` decodes the Bearer JWT and loads an active user.
   - `require_permission("...")` checks the role-permission catalogue.
   - Department-scoped roles are filtered in queries and writes.
4. The router performs workflow validation and writes domain + audit records in one transaction.
5. SQLAlchemy commits; FastAPI serializes a Pydantic response.

### Authentication

- Login: `POST /api/auth/login` with JSON `{ email, password }`.
- Passwords are hashed with Argon2.
- Successful login returns a signed HS256 JWT (default lifetime 480 minutes) and the current-user payload, including effective permissions.
- The token is sent as `Authorization: Bearer <token>`.
- `GET /api/auth/me` returns the user and effective permissions.
- Tokens are stateless; there is no refresh/revocation list in the prototype.

### Authorization and scoping

- `PERMISSIONS` is the single catalogue used by the backend and exposed to the frontend through `/api/auth/me`.
- `ROLE_PERMISSIONS` maps roles to permissions.
- `DEPARTMENT_SCOPED_ROLES` limits Maintenance Manager, Department Supervisor, and Technician to their department.
- Report confidentiality is enforced in list/detail serialization, including linked hazards.

### Error model

The API uses standard HTTP status codes with a JSON `detail` string:

| Code | Meaning in this project |
| --- | --- |
| `400` | Invalid reference (for example, missing department/owner) |
| `401` | Missing, invalid, or expired credentials; bad login |
| `403` | Authenticated but not permitted, wrong department, confidentiality, self-verification, high-risk acceptance by non-AM |
| `404` | Record not found |
| `409` | Invalid workflow transition or duplicate/conflicting record |
| `422` | Pydantic validation failure (for example, invalid email or out-of-range score) |

Workflow conflicts are intentionally `409`, not `400`, to distinguish state conflicts from malformed input.

### Audit writing

`record_audit(db, actor, action, entity_type, entity_id, summary, details)` appends an `audit_log` row in the same transaction as the domain change. Typical actions include:

- `report.created`, `report.review_started`, `report.reviewed`
- `hazard.created`, `hazard.updated`, `hazard.report_linked`, `hazard.closed`
- `risk.initial_assessed`, `risk.residual_assessed`, `risk.accepted`
- `action.created`, `action.progress_updated`, `action.evidence_submitted`, `action.verified`, `action.rejected`
- `moc.created`, `moc.submitted`, `moc.review_started`, `moc.approved`, `moc.rejected`, `moc.implemented`, `moc.post_review_completed`
- `spi.*`, `audit.*`, `promotion.*`, `user.created`, `settings.demo_data_loaded`

The audit log is append-only through the API: there is no update or delete endpoint.

---

## 4. Frontend structure

```
frontend/src/
├── pages/          # login, overview, reports, hazards, actions, changes,
│                   # assurance, promotion, admin, audit trail + detail pages
├── components/
│   ├── ui/         # button, card, dialog, form, table, badge, toast, misc
│   ├── brand.tsx
│   ├── protected-route.tsx
│   ├── risk-matrix.tsx
│   └── status-badge.tsx
├── hooks/use-auth.tsx
├── layouts/app-layout.tsx
├── services/api.ts
├── types/index.ts
├── App.tsx
└── main.tsx
```

### Routing

| Route | Page | Guard |
| --- | --- | --- |
| `/login` | Login | Public; redirects authenticated users |
| `/overview` | Overview | Authentication |
| `/reports`, `/reports/:id` | Reporting | Authentication |
| `/hazards`, `/hazards/:id` | Hazards & risk | Authentication |
| `/actions`, `/actions/:id` | Actions | Authentication |
| `/changes`, `/changes/:id` | MOC | `moc:read` |
| `/assurance` | Assurance | Authentication |
| `/promotion` | Promotion | Authentication |
| `/admin` | Administration | `user:manage` |
| `/audit-trail` | Audit trail | `auditlog:read` |
| `*` | Redirect to `/overview` | — |

`ProtectedRoute` redirects anonymous users to `/login` with the attempted path in location state. `RequirePermission` renders an explicit permission-denied screen rather than a broken page.

### Data fetching

- TanStack Query manages caching, retries (one retry), and invalidation.
- `services/api.ts` is the single HTTP client: it attaches the token, serializes query parameters, throws a typed `ApiError`, and handles `204`.
- Pages use loading, error, and empty states rather than placeholder numbers.
- Dashboard and module figures come from database-backed endpoints.

### UI composition

- Tailwind CSS with a small set of hand-written shadcn-style primitives.
- Dialogs are accessible (`role="dialog"`, `aria-modal`, labelled close button).
- The sidebar is responsive and collapses to a mobile menu.
- A demo-mode banner is shown when demonstration data is present or the data mode is `demo`.
- Action and workflow controls are hidden or disabled when the user lacks the permission or the record is in the wrong state; the backend still enforces the rule.

---

## 5. Data storage and migrations

- Alembic owns the schema. The initial revision creates all tables and constraints.
- The backend applies `alembic upgrade head` at startup.
- `Base.metadata` is used by tests to drop/recreate the `public` schema in the isolated test database.
- Timestamps are stored with time zone information; the backend uses UTC.
- References are human-readable and assigned after flush:
  - `RPT-YYYY-NNNN`
  - `HAZ-YYYY-NNNN`
  - `ACT-YYYY-NNNN`
  - `MOC-YYYY-NNNN`
  - `AUD-YYYY-NNNN`

See [DATA-MODEL.md](DATA-MODEL.md) for table details.

---

## 6. Configuration

Configuration is loaded by `pydantic-settings` from the environment and an optional `.env`:

| Setting | Used by | Notes |
| --- | --- | --- |
| `DATABASE_URL` | SQLAlchemy, Alembic | Compose builds it from the Postgres variables |
| `SECRET_KEY` | JWT signing | Development default is insecure |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | JWT | Default 480 |
| `CORS_ORIGINS` | FastAPI CORS | Comma-separated |
| `SEED_MODE` | Seed | `demo` or `clean` |
| `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD` | Clean seed | Initial Accountable Manager |
| `DEMO_PASSWORD` | Demo seed | Required local value for newly created demo users; no shared default |
| `POSTGRES_*` | Compose database | Credentials and database name |

---

## 7. Deployment and operational notes

- The stack is intended for local academic evaluation, not production.
- There is no TLS termination, WAF, reverse-proxy authentication, rate limiting, or secret manager.
- PostgreSQL is exposed on host port 5432 for convenience; a production deployment would not publish it.
- The named volume is the only persistent state. Backups are not automated.
- Logs are available with `docker compose logs`.
- Health is exposed at `GET /api/health` (database `SELECT 1`).
- OpenAPI documentation is available at `/docs` and `/openapi.json`.

---

## 8. Testing architecture

- Backend tests import the FastAPI app and use `TestClient`.
- `conftest.py` changes the database name in the provided `DATABASE_URL` to `nilesky_test` before importing the app; the test suite requires a disposable isolated database.
- A session fixture drops and recreates the `public` schema, then runs `alembic upgrade head`.
- A function fixture truncates application tables and seeds deterministic users/departments.
- Playwright runs against the Compose frontend at `http://localhost:8081` with one Chromium worker to keep state changes predictable.

See [TESTING.md](TESTING.md).
