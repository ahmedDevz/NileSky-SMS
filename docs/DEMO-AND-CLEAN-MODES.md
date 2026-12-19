# Demo and Clean Modes

NileSky SMS can start in one of two data modes. The mode is selected at **first initialization** by `SEED_MODE`. After that, the seed is idempotent and never changes existing operational data.

> **Non-destructive guarantee.** No application code path deletes operational records, truncates tables, or wipes the database. The seed skips when operational data exists, and the administration demo-data loader refuses when any operational record is present. **Never run `docker compose down -v`** — it removes the `nilesky_pgdata` volume that holds the data.

---

## 1. Mode comparison

| | Demo mode | Clean mode |
| --- | --- | --- |
| `SEED_MODE` | `demo` | `clean` |
| Operational data | 43 fictional records across 9 tables | None |
| Users | 11 fictional users plus organization data | One initial Accountable Manager from `INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD` |
| Departments | 7 | 7 |
| Locations | 3 | 3 |
| Purpose | Teaching, demonstrations, screenshots, E2E tests | A blank operational start for entering your own records |
| Password | Private local `DEMO_PASSWORD` set before the first seed | Private local `INITIAL_ADMIN_PASSWORD` for clean mode |
| Demo banner | Shown | Not shown |

Organization data (departments and locations) is configuration, not operational data, and is created in both modes. Re-running the seed in either mode reuses existing organization rows instead of duplicating them.

---

## 2. What demo mode creates

The exact number of operational records is **43**:

| Table | Count | Examples |
| --- | :---: | --- |
| Safety reports | 7 | FOD finding, expired torque wrench, hydraulic spill, missing tool, schedule pressure, wrong part tag, poor lighting |
| Hazards | 5 | FOD contamination, out-of-calibration tools, hydraulic spill, incorrect part identification, insufficient lighting |
| Safety actions | 6 | Five hazard actions plus one audit-finding corrective action |
| Change requests | 3 | Tool calibration recall revision, GSE parking relayout, component-shop lighting upgrade |
| SPIs | 6 | Maintenance error rate, FOD findings, tool control discrepancies, overdue actions, repeat hazard rate, training completion |
| Audits | 3 | Tool control/calibration, FOD prevention (planned), line shift handover |
| Audit findings | 2 | Both belong to the tool control/calibration audit |
| Bulletins | 3 | Two published, one draft |
| Campaigns | 2 | Zero FOD week (active), human factors refresher (planned) |
| Training records | 8 | Seven completed/scheduled records plus one expired record |

Each SPI has six monthly measurements. The demo also includes seven demonstration audit-log entries.

### Demo scenario states

The dataset is designed to exercise every part of the workflow:

- **H4** (incorrect part identification) is fully closed: initial → residual → acceptance → verified action → closure.
- **H1** (FOD) has a residual assessment and is ready for acceptance.
- **H2** (tool calibration) has an action with evidence submitted, awaiting verification.
- **H3** (hydraulic spill) has an action in progress and is overdue.
- **H5** (component-shop lighting) has only an initial high-risk assessment.
- **M1** is implemented, **M2** is submitted, **M3** has completed post-review.
- One confidential report (R2) and one confidential report submitted by a supervisor (R5).
- One draft bulletin demonstrates non-manager visibility rules.

### Demo accounts

All demo accounts created on first initialization receive the private `DEMO_PASSWORD` value from the local environment. This repository does not publish a shared demo password. Changing the value does not change password hashes for accounts that already exist.

| Role | Email |
| --- | --- |
| Accountable Manager | `admin@nilesky.demo` |
| Safety Manager | `safety.manager@nilesky.demo` |
| Safety Officer | `safety.officer@nilesky.demo` |
| Maintenance Manager | `maintenance.manager@nilesky.demo` |
| Department Supervisor | `supervisor.line@nilesky.demo` |
| Compliance Manager | `compliance@nilesky.demo` |
| Training Manager | `training@nilesky.demo` |
| Technician (Base) | `technician@nilesky.demo` |
| Technician (Components) | `component.tech@nilesky.demo` |
| Technician (Line) | `line.tech@nilesky.demo` |
| Auditor | `auditor@nilesky.demo` |

---

## 3. What clean mode creates

- 7 departments: Safety & Quality, Base Maintenance, Line Maintenance, Component Maintenance, Compliance, Training, Executive Office.
- 3 locations: Main Maintenance Hangar, Airport Line Maintenance Station, Component Maintenance Shop.
- One Accountable Manager:

| Setting | Default |
| --- | --- |
| `INITIAL_ADMIN_EMAIL` | `admin@nilesky.local` |
| `INITIAL_ADMIN_PASSWORD` | Private local password configured in `.env` |

The initial administrator is created with role `accountable_manager` in the Executive Office. The password must be configured locally; no default password is provided.

No reports, hazards, actions, changes, SPIs, audits, bulletins, campaigns, or training records are created.

---

## 4. Idempotency and non-destructive behaviour

### Startup seed

At container start the backend runs:

```sh
alembic upgrade head
python -m app.seed --mode "$SEED_MODE"
uvicorn app.main:app --host 0.0.0.0 --port 8000
```

The seed:

1. Ensures configuration (departments/locations) using get-or-create logic.
2. Counts all operational records across reports, hazards, actions, changes, SPIs, audits, bulletins, campaigns, and training.
3. If the count is greater than zero:
   - prints `Seed skipped: N operational record(s) already exist. Existing data is preserved.`;
   - sets the data mode only if it is missing;
   - **does not create, update, or delete operational data**.
4. If the count is zero, creates either the demo dataset or the clean administrator/organization structure.

### Administration demo-data loader

`POST /api/admin/demo-data` (permission `user:manage`):

- If any operational record exists, returns **409** with:
  > Demonstration data can only be loaded into a database with no operational records. No data has been deleted or modified.
- If the database is empty, creates demo users and demo records, sets the mode to `demo`, and writes an audit entry.

The loader is therefore safe to expose in the prototype: it cannot overwrite existing work.

### Database migrations

`alembic upgrade head` applies pending schema migrations. The initial revision creates the schema; it does not seed or delete data. Migrations are additive in this prototype.

---

## 5. Choosing or changing modes safely

### First start

1. Set `SEED_MODE=demo` or `SEED_MODE=clean` in `.env`.
2. Start the stack:

   ```powershell
   docker compose up -d --build
   ```

The choice applies to the empty database created on first startup.

### Evaluating the other mode without destroying data

Do **not** delete the volume and do **not** run `docker compose down -v`.

Use one of these safe options:

**Option A — separate database name on the same PostgreSQL service**

1. Create a new database (for example `nilesky_clean`) using `psql` or a database tool.
2. Start a separate backend container or Compose project with:
   - `DATABASE_URL=postgresql+psycopg://nilesky:<password>@db:5432/nilesky_clean`
   - `SEED_MODE=clean`
3. Point a separate frontend at that backend, or access the API directly.

**Option B — separate Compose project**

Use a distinct project name and distinct volume so the two stacks are fully isolated:

```powershell
$env:COMPOSE_PROJECT_NAME = "nilesky-clean"
# use a separate .env with different POSTGRES_DB and volume settings
docker compose up -d --build
```

The original `nilesky_pgdata` volume is untouched.

**Option C — inspect the current mode**

As an Accountable Manager, open **Administration** or call:

```http
GET /api/admin/settings
```

The response shows `data_mode`, `operational_records`, `demo_records`, `demo_available`, `demo_users`, and per-table counts. `demo_available` is true only when the operational count is zero.

### Reseeding

```powershell
docker compose exec backend python -m app.seed --mode demo
docker compose exec backend python -m app.seed --mode clean
```

On a non-empty database this prints the skip message and changes nothing.

---

## 6. Demonstration walkthrough

A suggested evaluation path using the demo data:

1. **Sign in as Safety Officer** (`safety.officer@nilesky.demo`).
2. Open **Safety Reporting** and review the submitted reports; note the confidential report is visible because the Safety Officer holds `report:confidential`.
3. Open **Hazards & Risks → H5** and see the initial high risk (score 20) with no actions.
4. Open **H2** and verify the action with submitted evidence (the Safety Officer is not its owner).
5. Open **H1** and inspect initial vs residual assessment; sign in as **Safety Manager** (`safety.manager@nilesky.demo`) and accept the medium residual risk.
6. Sign in as **Accountable Manager** (`admin@nilesky.demo`) and confirm high-risk acceptance is available, plus Administration and Audit Trail.
7. Open **Audit Trail** and filter by `hazard` or `safety_action`.
8. Sign in as **Technician** (`technician@nilesky.demo`) and confirm Administration, Audit Trail, and MOC are unavailable; submit a report and update an assigned action.
9. Sign in as **Compliance Manager** (`compliance@nilesky.demo`) and inspect audits, findings, and the audit trail.
10. Open **Administration** as the Accountable Manager and confirm demo-data loading is refused because operational records exist.

The demonstration data is fictional and may be modified during a walkthrough. Because the seed is non-destructive, changes are not reset automatically.

---

## 7. Test database isolation

The automated backend suite uses a **separate database**, `nilesky_test`, on the same PostgreSQL service. It is created by `infra/db/init/01-create-test-db.sql` when the data volume is first initialized.

- `backend/tests/conftest.py` changes the database name to `nilesky_test` before importing the app.
- The suite checks the parsed database name is exactly `nilesky_test` before running destructive fixtures.
- The schema fixture drops and recreates the `public` schema **in the test database only**, then runs `alembic upgrade head`.
- No test fixture points at the development database.

If the PostgreSQL volume predates the init script, create `nilesky_test` once manually; the init script only runs on first volume creation. See [TESTING.md](TESTING.md).

---

## 8. Safety rules for operators of the prototype

- Never run `docker compose down -v`.
- Never delete the `nilesky_pgdata` volume.
- Never point the test suite at the development database.
- Do not use the prototype for real safety decisions.
- Replace `SECRET_KEY` and all default passwords before any shared deployment.
- Treat demo data as fictional; do not present it as operational history.
