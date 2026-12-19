# NileSky SMS — Demo Checklist

This checklist prepares the live demonstration. It is **read-only**: the demo does not create, update, or delete records. All credentials are referenced through the login page's demo account buttons; the password is pre-filled and is documented in README.md. Do not write passwords into this document.

---

## 1. Service and health checks

| Check | How | Expected result |
|---|---|---|
| Docker services | `docker compose ps` | `db`, `backend`, `frontend` are `Up` (`db` also `healthy`) |
| Frontend health | Open `http://localhost:8081/api/health` | HTTP 200, JSON `{"status":"ok","app":"NileSky SMS",...}` |
| Backend health | Open `http://localhost:8000/api/health` | HTTP 200, same JSON |
| Application URL | Open `http://localhost:8081` | Login page (or the app shell if already signed in) |
| Demo data mode | Sign in as Accountable Manager, open Administration (`/admin`) | `data_mode` = `demo`, `operational_records` = 43, `demo_available` = `false` |

Command examples (PowerShell):

```powershell
docker compose ps
Invoke-WebRequest -Uri "http://localhost:8081/api/health" -UseBasicParsing
Invoke-WebRequest -Uri "http://localhost:8000/api/health" -UseBasicParsing
```

(Bash alternative: `curl.exe http://localhost:8081/api/health`.)

## 2. Login sequence for each required role

The login page has one-click demo account buttons: **Safety Manager**, **Safety Officer**, **Accountable Manager**, **Technician**. The password field is pre-filled.

| Step | Action | Account shown on screen |
|---|---|---|
| 1 | Open `http://localhost:8081` | Login page |
| 2 | Click the demo account button for the required role | Email is filled in |
| 3 | Click **Sign in** | App shell opens on `/overview` |
| 4 | To change role: user menu (top right) → **Sign out**, then repeat steps 1–3 with the other role's button |

Required roles in this demo (in order): **Accountable Manager** → (later) **Technician** → (briefly) **Safety Officer**.

| Role | Email (for the record) | Department | Used for |
|---|---|---|---|
| Accountable Manager | `admin@nilesky.demo` | Executive Office | Overview, Administration, Audit trail, full record views |
| Technician | `technician@nilesky.demo` | Base Maintenance | Department scoping, hidden modules, confidential report masking |
| Safety Officer | `safety.officer@nilesky.demo` | Safety & Quality | Confidential report access |

## 3. Navigation paths per demonstration section

| Section | Route (URL path) | Screen to open | Data/record to display |
|---|---|---|---|
| Overview | `/overview` | Overview | KPI cards (total reports 7, 3 awaiting review, open hazards 4, high-risk hazards 2, pending actions 3, 1 overdue) |
| Safety Reporting | `/reports` | Safety Reporting list | Report references `RPT-2026-0001` … `RPT-2026-0007` with statuses |
| Report detail | `/reports/6` | Report detail | `RPT-2026-0006` — "Incorrect part tag found at receiving inspection", status `Classified`, disposition `hazard_indication`, linked hazard `HAZ-2026-0004` |
| Hazards | `/hazards` | Hazards & Risks list | Hazard references `HAZ-2026-0001` … `HAZ-2026-0005` |
| Hazard detail | `/hazards/4` | Hazard detail | `HAZ-2026-0004` — status `Closed`, initial risk score 8 (medium), residual risk score 4 (low), action `ACT-2026-0005`, linked report `RPT-2026-0006`, risk acceptance, closure notes |
| Other hazard details | `/hazards/1`, `/hazards/2`, `/hazards/5` | Hazard detail | `HAZ-2026-0001` (residual assessed, no acceptance), `HAZ-2026-0002` (initial high, action with evidence submitted), `HAZ-2026-0005` (initial high, under assessment) |
| Safety Actions | `/actions` | Safety Actions list | Action references `ACT-2026-0001` … `ACT-2026-0006` with statuses `verified`, `evidence_submitted`, `in_progress` |
| Action detail | `/actions/5` | Action detail | `ACT-2026-0005` — verified, progress 100%, owner Ahmed Fathy, verified by Nour Hassan, evidence summary and reference |
| Other action details | `/actions/1`, `/actions/2`, `/actions/3`, `/actions/4`, `/actions/6` | Action detail | `ACT-2026-0003` (evidence submitted), `ACT-2026-0004` (in progress, 40%, overdue), `ACT-2026-0006` (corrective, in progress) |
| Management of Change | `/changes` | Changes list | `MOC-2026-0001` (implemented), `MOC-2026-0002` (submitted), `MOC-2026-0003` (post_review_completed) |
| Safety Assurance | `/assurance` | Assurance | SPIs `SPI-01` … `SPI-06` (3 on target, 3 off target); 3 audits (2 completed, 1 planned); 2 findings open |
| Safety Promotion | `/promotion` | Promotion | 2 published bulletins, 1 draft bulletin (draft hidden from non-managers); 2 campaigns |
| Audit Trail | `/audit-trail` | Audit trail | 7 demo entries; filters (entity type, entity id, action) |
| Administration | `/admin` | Administration | Settings: data_mode `demo`, 43 operational records, demo_available `false` |

Direct URL probes used for the role demo (expected to show the access-restricted state for the Technician):

- `/admin`
- `/audit-trail`
- `/changes`
- `/hazards/3` (Line Maintenance record; the Technician is department-scoped to Base Maintenance, so the record detail returns 403 / an error state)

## 4. Record identifiers

| Record | Reference / ID | Title |
|---|---|---|
| Report | `RPT-2026-0006` (id 6) | Incorrect part tag found at receiving inspection |
| Hazard (demo scenario) | `HAZ-2026-0004` (id 4) | Incorrect part identification during receiving |
| Action (demo scenario) | `ACT-2026-0005` (id 5) | Introduce independent part-tag verification at receiving |
| Initial assessment | id 5 | likelihood 2, severity 4, score 8, medium |
| Residual assessment | id 6 | likelihood 1, severity 4, score 4, low |
| Risk acceptance | id 1 | accepted by Nour Hassan |
| Hazard closure | `HAZ-2026-0004` | closed by Nour Hassan, closure notes recorded |
| Other hazards | `HAZ-2026-0001` … `HAZ-2026-0005` | FOD, tool calibration, hydraulic spill, insufficient lighting |
| Other actions | `ACT-2026-0001` … `ACT-2026-0006` | including verified, evidence_submitted and in_progress actions |
| Change requests | `MOC-2026-0001` … `MOC-2026-0003` | implemented, submitted, post_review_completed |
| SPIs | `SPI-01` … `SPI-06` | Maintenance Error Rate … Safety Training Completion |
| Audits | 3 records | 2 completed, 1 planned |
| Audit findings | 2 records | 1 high, 1 medium, both open |
| Bulletins | 3 records | 2 published, 1 draft |
| Campaigns | 2 records | 1 active, 1 planned |
| Audit log entries | 7 | demo entries, e.g. `hazard.created` for HAZ-2026-0005, `risk.initial_assessed` for HAZ-2026-0005, `action.evidence_submitted` for ACT-2026-0003 |

## 5. Required role changes

The demo uses three roles in this order:

1. **Accountable Manager** (`admin@nilesky.demo`) — modules M0–M5, M7, M8, and the direct URL probes that must fail for the Technician.
2. **Technician** (`technician@nilesky.demo`) — module M6 (department scoping and hidden modules).
3. **Safety Officer** (`safety.officer@nilesky.demo`) — optional, in module M2, to show confidential report access.

Sign out between roles using the user menu → **Sign out**.

## 6. Expected visible outcomes by module

| Module | Expected outcome |
|---|---|
| M0 Opening | Login page with demo account buttons; no console errors |
| M1 Overview | KPI cards and SPI summary match database values; "DEMO DATA" badge and demo banner visible |
| M2 Safety Reporting | Report list with 7 reports (or 3 for the Technician); `RPT-2026-0006` detail shows classified/hazard_indication and the linked hazard |
| M3 Scenario hazard | `HAZ-2026-0004` detail shows Closed status, initial 8 (medium), residual 4 (low), verified action, acceptance, closure notes, all workflow steps completed |
| M4 Other hazards | `HAZ-2026-0001` residual assessed without acceptance; `HAZ-2026-0002` initial high with an action awaiting verification; `HAZ-2026-0003` action in progress and overdue; `HAZ-2026-0005` initial high under assessment |
| M5 Actions | Action list with verified / evidence_submitted / in_progress actions; `ACT-2026-0005` detail shows verifier and evidence |
| M6 Roles | Technician navigation lacks Administration, Audit trail, and Management of Change; direct URL probes to /admin, /audit-trail, /changes, /hazards/3 show access-restricted/error states |
| M7 Assurance, changes, promotion, audit | SPI target statuses (3 on / 3 off); draft bulletin hidden from non-managers; audit trail shows 7 entries; Administration settings show demo mode with 43 operational records |

## 7. Cleanup and restoration requirements

- **No cleanup is required.** The demonstration is read-only; no record was created, updated, or deleted.
- Do not re-run the seed: the seed is idempotent and will skip if operational records exist; it will not reset anything.
- Do not use the Administration demo-data loader: it returns 409 because the database has operational records.
- Do not delete Docker volumes or run destructive Docker commands.
- If, contrary to the script, a record was accidentally created, leave it and inform the committee; do not delete it.
