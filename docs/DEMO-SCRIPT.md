# NileSky SMS — Live Demonstration Script

**Duration:** 12–15 minutes (planned total: 14 minutes)
**Audience:** Academic evaluation committee
**Purpose:** Show the accepted NileSky SMS prototype working end to end, using the seeded demo database as the presentation baseline.

> **Ground rule:** This demonstration is **read-only**. No record is created, updated, or deleted during the demo. The presenter narrates the story of a hazard that is *already recorded* in the demo data. Nothing in this script requires a write operation, and nothing is left modified.

> **Fictional content:** NileSky Maintenance Services is a fictional organization. All reports, hazards, actions, assessments, and audit entries shown here are fictional demonstration data.

---

## 1. Prerequisites before the demo

1. The Docker Compose stack is running: services `db`, `backend`, and `frontend` are `Up` (or `healthy` for `db`).
2. Health checks pass:
   - `http://localhost:8081/api/health` returns `{"status":"ok",...}` (200).
   - `http://localhost:8000/api/health` returns 200.
3. Open the application at **http://localhost:8081**.
4. Sign in using the login page. The login page offers one-click demo account buttons. The password field is pre-filled; do not write passwords in this document.
5. Sign out between roles using the user menu → **Sign out**.

## 2. The demonstration scenario (fictional)

The story is fictional, but it is mapped onto existing seeded records. The scenario is:

> A component arrived at stores with a wrong part tag. A technician reported it, the report was reviewed and classified as a hazard indication, a hazard was created and linked to the report, an initial risk was assessed, a mitigation action was assigned, the action's evidence was submitted and verified by an independent user, the residual risk was reassessed, the residual risk was accepted, and the hazard was closed.

All eleven steps already exist in the seeded data as **HAZ-2026-0004** ("Incorrect part identification during receiving"). The demo shows the recorded state; it does not re-run the transitions (that would mutate the baseline).

### Step-to-record mapping

| # | Story step | Existing record(s) |
|---|---|---|
| 1 | Technician identifies a potential safety issue | Report `RPT-2026-0006` — "Incorrect part tag found at receiving inspection", reporter Mariam Fouad (technician, Component Maintenance) |
| 2 | Technician submits a safety report | `RPT-2026-0006`, status `submitted`, later `classified` |
| 3 | Authorized safety user reviews it | Reviewer Nour Hassan (Safety Manager), disposition `hazard_indication`, review notes recorded |
| 4 | Issue classified as a hazard | Hazard `HAZ-2026-0004` — "Incorrect part identification during receiving", linked to `RPT-2026-0006` |
| 5 | Initial risk assessment | Assessment id 5: likelihood 2, severity 4, score 8, category `medium` |
| 6 | Mitigation action assigned | Action `ACT-2026-0005` — "Introduce independent part-tag verification at receiving", owner Ahmed Fathy (Maintenance Manager) |
| 7 | Evidence submitted | `ACT-2026-0005`: progress 100%, evidence summary "Evidence recorded in the demonstration dataset.", evidence reference "Demo evidence reference" |
| 8 | Independent verification | `ACT-2026-0005` verified by Nour Hassan (Safety Manager) on 23 Nov 2026; the owner Ahmed Fathy is not the verifier |
| 9 | Residual risk reassessed | Assessment id 6: likelihood 1, severity 4, score 4, category `low`; the initial assessment (score 8) is unchanged |
| 10 | Authority accepts the residual risk | Risk acceptance id 1, justification recorded, accepted by Nour Hassan (Safety Manager) on 28 Nov 2026 |
| 11 | Hazard closed | `HAZ-2026-0004` status `closed`, closed by Nour Hassan on 29 Nov 2026, closure notes recorded |

Supporting records for context (also read-only):

| Record | Reference / ID | What it shows |
|---|---|---|
| Report `RPT-2026-0002` | `RPT-2026-0002` (confidential) | Confidential report protection |
| Report `RPT-2026-0005` | `RPT-2026-0005` (confidential) | Confidential report protection |
| Hazard `HAZ-2026-0001` | `HAZ-2026-0001` | Initial 12 (`medium`), residual 6 (`medium`), two verified actions, residual assessed but not yet accepted |
| Hazard `HAZ-2026-0002` | `HAZ-2026-0002` | Initial 15 (`high`), one action with evidence submitted, awaiting verification |
| Hazard `HAZ-2026-0003` | `HAZ-2026-0003` | Initial 9 (`medium`), one action in progress and overdue |
| Hazard `HAZ-2026-0005` | `HAZ-2026-0005` | Initial 20 (`high`), under assessment, no actions |
| Action `ACT-2026-0001` | `ACT-2026-0001` | Verified mitigation for HAZ-2026-0001 |
| Action `ACT-2026-0002` | `ACT-2026-0002` | Verified mitigation for HAZ-2026-0001 |
| Action `ACT-2026-0004` | `ACT-2026-0004` | In progress (40%), overdue, for HAZ-2026-0003 |
| Action `ACT-2026-0006` | `ACT-2026-0006` | Corrective action linked to an audit finding, in progress (30%) |
| Change requests | `MOC-2026-0001` (implemented), `MOC-2026-0002` (submitted), `MOC-2026-0003` (post_review_completed) | Management of Change states |
| SPIs | `SPI-01` … `SPI-06` | Safety performance indicators, 3 on target, 3 off target |
| Audits | 3 records (2 completed, 1 planned) | Safety assurance |
| Audit findings | 2 (1 high, 1 medium, both open) | Safety assurance |
| Bulletins | 3 (2 published, 1 draft) | Safety promotion |
| Campaigns | 2 (1 active, 1 planned) | Safety promotion |
| Audit log | 7 demo entries | Traceability examples |

## 3. Accounts and roles used in the demo

| Email | Role | Department | Used for |
|---|---|---|---|
| `admin@nilesky.demo` | Accountable Manager | Executive Office | Overview, Administration, Audit trail, high-risk governance view |
| `safety.manager@nilesky.demo` | Safety Manager | Safety & Quality | Report review, risk acceptance, action verification, MOC, assurance |
| `safety.officer@nilesky.demo` | Safety Officer | Safety & Quality | Confidential report access, risk assessment, action verification |
| `technician@nilesky.demo` | Technician | Base Maintenance | Department scoping, hidden modules, confidential report masking |
| `auditor@nilesky.demo` | Auditor | Compliance | Audit trail read access |

All demo accounts authenticate with the password documented in README.md; the login form pre-fills it. Do not write the password in this document.

## 4. Module script

Each module contains: what to say before it, the screen to open, the required account/role, the data or record to display, the action to perform (if safe and necessary), what the committee should observe, the expected result, and a transition sentence to the next module.

### M0 — Opening and ground rules (0 min 30 s)

- **Before:** Say: "Good morning. This is a demonstration of the NileSky SMS, an academic prototype for a fictional MRO. Everything you see is fictional demo data. The system is not certified and must not be used for real operational safety decisions."
- **Screen to open:** http://localhost:8081 (login page).
- **Account/role required:** none (anonymous).
- **Data or record to display:** the login page, including the "Academic prototype" note and the demo account buttons (Safety Manager, Safety Officer, Accountable Manager, Technician).
- **Action to perform (if safe and necessary):** none.
- **What the committee should observe:** The login page renders; the application is served at http://localhost:8081; no browser console errors.
- **Expected result:** The login page shows with demo account buttons; the page title is "NileSky SMS".
- **Transition:** "Let's sign in."

### M1 — Sign in and Overview (1 min 30 s)

- **Before:** Say: "I will sign in as the Accountable Manager. This role can see the whole organization, administration, and the audit trail."
- **Screen to open:** Login page, then http://localhost:8081 (Overview).
- **Account/role required:** Accountable Manager (`admin@nilesky.demo`) via the "Accountable Manager" demo account button.
- **Data or record to display:** Overview KPIs: total safety reports 7, 3 awaiting review, open hazards 4, high-risk hazards 2, pending safety actions 3, 1 overdue; risk distribution low 0 / medium 2 / high 2; SPI summary 6 active, 3 on target, 3 off target; recent activity list (7 demo entries).
- **Action to perform (if safe and necessary):** click the "Accountable Manager" demo account button, then "Sign in".
- **What the committee should observe:** KPI cards update from live database records; the "DEMO DATA" badge and the demo-mode banner appear.
- **Expected result:** The Overview shows the values above (they match `GET /api/dashboard/summary`).
- **Transition:** "Now let's look at safety reporting."

### M2 — Safety Reporting (1 min 30 s)

- **Before:** Say: "Reports are the entry point. Let me show the report register, then a classified report, and then the effect of confidentiality and department scoping."
- **Screen to open:** /reports (nav "Safety Reporting"), then a report detail.
- **Account/role required:** Accountable Manager for the full list; then sign out and sign in as Technician for scoping; then sign in as Safety Officer for confidential access.
- **Data or record to display:** Report register with references `RPT-2026-0001` … `RPT-2026-0007`: statuses `classified` (0001, 0002, 0004, 0006), `under_review` (0003), `submitted` (0005, 0007). Confidential reports: `RPT-2026-0002` and `RPT-2026-0005`.
- **Action to perform (if safe and necessary):** Open the report detail for `RPT-2026-0006` (/reports/6). Then sign out, sign in as Technician, open /reports (only own reports visible: `RPT-2026-0001`, `RPT-2026-0002`, `RPT-2026-0004`; `RPT-2026-0005` hidden). Then sign in as Safety Officer and open /reports (all 7 reports visible, including the confidential ones, because the Safety Officer holds `report:confidential` and `report:read_all`).
- **What the committee should observe:** The report register lists the seeded reports; `RPT-2026-0006` is `classified` with disposition `hazard_indication`, reviewed by Nour Hassan, and linked to hazard `HAZ-2026-0004`.
- **Expected result:** `RPT-2026-0006` detail shows status `Classified`, reviewer Nour Hassan, review notes, and the linked hazard `HAZ-2026-0004`. The Technician sees only 3 own reports; the confidential report `RPT-2026-0005` is hidden from the Technician but visible to the Safety Officer.
- **Transition:** "Now the hazards and the demonstration scenario."

### M3 — The demonstration scenario: hazard `HAZ-2026-0004` (2 min 30 s)

- **Before:** Say: "This is the fictional scenario from the beginning to the end: a wrong part tag at receiving. The whole lifecycle is already recorded on this hazard, so we only read it."
- **Screen to open:** /hazards (nav "Hazards & Risks"), then click the hazard `HAZ-2026-0004`.
- **Account/role required:** Accountable Manager (any role that can read the record).
- **Data or record to display:** Hazard detail for `HAZ-2026-0004` — status `Closed`; description; department Base Maintenance; "0 open / 1 total" actions; closed date 29 Nov 2026; closure notes; risk matrix with Initial (likelihood 2, severity 4, score 8, medium) and Residual (likelihood 1, severity 4, score 4, low) markers; risk assessment history (Residual `Low` · 4, then Initial `Medium` · 8) with rationales; safety action `ACT-2026-0005` (verified, owner Ahmed Fathy, due 13 Nov 2026, 100%); linked safety report `RPT-2026-0006`; workflow status steps all completed; risk acceptance with justification and acceptor Nour Hassan.
- **Action to perform (if safe and necessary):** none (read-only).
- **What the committee should observe:** One screen shows the full story: report → hazard → initial risk → action → evidence → independent verification → residual risk → acceptance → closure.
- **Expected result:** The hazard detail shows the initial assessment unchanged at score 8 and a separate residual assessment at score 4; the action is verified; the acceptance exists; the hazard status is `closed`; closure notes are recorded.
- **Transition:** "Next, the risk assessment method and the other hazards that stop at different stages."

### M4 — Risk assessment, the 5×5 matrix, and the other hazard states (2 min)

- **Before:** Say: "Risk is computed with the project-defined 5×5 matrix: score = likelihood × severity; Low 1–4, Medium 5–12, High 15–25. Initial and residual assessments are separate records."
- **Screen to open:** /hazards, then open the hazard details for `HAZ-2026-0001`, `HAZ-2026-0002`, and `HAZ-2026-0005`.
- **Account/role required:** Accountable Manager (or Safety Officer).
- **Data or record to display:**
  - `HAZ-2026-0001`: status `residual_assessed`; initial 12 (`medium`), residual 6 (`medium`); two verified actions; no acceptance yet (acceptance missing).
  - `HAZ-2026-0002`: status `mitigation_in_progress`; initial 15 (`high`); one action (`ACT-2026-0003`) with evidence submitted, awaiting verification.
  - `HAZ-2026-0003`: status `mitigation_in_progress`; initial 9 (`medium`); one action (`ACT-2026-0004`) in progress at 40%, overdue.
  - `HAZ-2026-0005`: status `under_assessment`; initial 20 (`high`); no actions.
  - The risk matrix card on the `HAZ-2026-0004` detail (shown in M3) with the Initial and Residual markers.
- **Action to perform (if safe and necessary):** none (read-only). Do not record any new assessment; the baseline must not be modified.
- **What the committee should observe:** Each hazard shows its own stage: closed, residual assessed without acceptance, mitigation in progress with an action awaiting verification or in progress, and initial high risk with no actions yet.
- **Expected result:** The 5×5 matrix shows all 25 cells with score = likelihood × severity and the documented thresholds; e.g., likelihood 3, severity 5 gives 15 and is `high`.
- **Transition:** "Now the safety actions."

### M5 — Safety Actions (1 min 30 s)

- **Before:** Say: "Actions carry an owner, a due date, progress and evidence, and each action is verified by someone other than the owner."
- **Screen to open:** /actions (nav "Safety Actions"), then action details.
- **Account/role required:** Accountable Manager (read-only view of all actions).
- **Data or record to display:**
  - `ACT-2026-0001`: verified, progress 100%, owner Ahmed Fathy, due 19 Sep 2026, verified by Nour Hassan.
  - `ACT-2026-0002`: verified, progress 100%, owner Ahmed Fathy, due 24 Oct 2026, verified by Nour Hassan.
  - `ACT-2026-0003`: `evidence_submitted`, progress 100%, owner Youssef Samir (technician), due 18 Dec 2026, evidence recorded, not yet verified.
  - `ACT-2026-0004`: `in_progress`, progress 40%, owner Mahmoud Adel (supervisor), due 3 Dec 2026 (overdue).
  - `ACT-2026-0005`: `verified`, progress 100%, owner Ahmed Fathy, due 13 Nov 2026, verified by Nour Hassan, evidence summary and reference recorded.
  - `ACT-2026-0006`: `in_progress`, progress 30%, corrective action linked to an audit finding, owner Karim Mostafa, due 28 Dec 2026.
- **Action to perform (if safe and necessary):** none (read-only). Do not attempt verification of `ACT-2026-0003`; it would require mutating the baseline.
- **What the committee should observe:** Verified actions show verifier, verification date and notes; `ACT-2026-0003` shows evidence submitted but not verified; `ACT-2026-0004` shows progress 40% and an overdue marker.
- **Expected result:** The action register lists all six actions with their statuses; the action detail for `ACT-2026-0005` shows owner, due date, verifier, verification notes and evidence.
- **Transition:** "Now role-based access control."

### M6 — Role-based access control (2 min)

- **Before:** Say: "Access is enforced by the backend, not only by the interface. Let me sign in as a Technician to see what that role can and cannot do."
- **Screen to open:** Sign out (user menu → Sign out), login page, then /overview.
- **Account/role required:** Technician (`technician@nilesky.demo`) via the "Technician" demo account button.
- **Data or record to display:** Technician's navigation (Overview, Safety Reporting, Hazards & Risks, Safety Actions, Safety Assurance, Safety Promotion) and the dashboard values for the Base Maintenance scope (3 reports, 2 open hazards, 1 high-risk, 1 pending action, 0 overdue).
- **Action to perform (if safe and necessary):** (a) open /admin directly → access-restricted page; (b) open /audit-trail directly → access-restricted page; (c) open /changes directly → access-restricted page; (d) open /hazards/3 (hydraulic spill, Line Maintenance) directly → access-restricted/error page because it is outside the Technician's department scope.
- **What the committee should observe:** The Technician navigation has no Administration, no Audit trail, no Management of Change links.
- **Expected result:** Direct URL access to /admin, /audit-trail, /changes shows the access-restricted state; /hazards/3 returns 403 for the Technician (cross-department access denied).
- **Transition:** "Finally, the wider system: safety assurance, management of change, promotion, and the audit trail."

### M7 — Safety assurance, Management of Change, Promotion, Audit trail (2 min)

- **Before:** Say: "Let me look at the assurance, change, promotion, and audit-trail modules."
- **Screen to open:** /assurance, /changes, /promotion, /audit-trail, and /admin (Administration).
- **Account/role required:** Accountable Manager (has `auditlog:read`, `user:manage`, and access to all modules).
- **Data or record to display:**
  - Assurance: SPI list `SPI-01` … `SPI-06` with latest value and target status (SPI-01 1.7 on target, SPI-02 2.0 on target, SPI-03 2.0 off target, SPI-04 1.0 off target, SPI-05 11.0 off target, SPI-06 96.0 on target); audits: 2 completed, 1 planned; 2 findings open (1 high, 1 medium).
  - Changes: `MOC-2026-0001` implemented, `MOC-2026-0002` submitted, `MOC-2026-0003` post_review_completed.
  - Promotion: bulletins — 2 published, 1 draft ("Winter operations awareness campaign" is a draft); campaigns — "Zero FOD week" (active), "Human factors refresher series" (planned).
  - Audit trail: 7 demo entries; filters available (entity type, entity id, action).
  - Administration: settings show data_mode `demo`, operational_records 43, demo_available `false`; the demo-data loader would refuse (409) because records exist.
- **Action to perform (if safe and necessary):** none (read-only). Do not attempt the demo-data loader.
- **What the committee should observe:** SPI target statuses are computed from the latest measurement and direction; the draft bulletin is hidden from non-managers (if the presenter compares, sign in as a non-manager); the audit trail lists workflow events.
- **Expected result:** The Assurance page shows 6 SPIs with computed target status; the Changes page shows the three change requests in their states; the Promotion page shows 2 published bulletins and hides the draft; the Audit trail shows the 7 seeded entries; the Administration settings show demo mode with 43 operational records.
- **Transition:** "Closing summary."

### M8 — Closing summary (0 min 30 s)

- **Before:** Say: "To summarize: we saw a report, a hazard, an initial risk, a mitigation action with evidence and independent verification, a residual risk reassessment, an acceptance, and a closure — all already recorded in the demo data, without modifying anything."
- **Screen to open:** Overview (last screen).
- **Account/role required:** Accountable Manager.
- **Data or record to display:** the Overview KPIs.
- **Action to perform (if safe and necessary):** none.
- **What the committee should observe:** The demo data banner is visible; all records are marked fictional.
- **Expected result:** The Overview reflects the database; no records were changed.
- **Transition:** End of presentation.

## 5. Limitations that are part of the demo

The following rules were verified by the acceptance audit with temporary records that were removed afterward; they cannot be shown live on the read-only baseline:

- An action owner cannot verify their own action (403).
- High residual risk can only be accepted by the Accountable Manager (403 for other roles).
- Creating a hazard-linked action before an initial risk assessment returns 409.
- A residual assessment before all actions are verified returns 409.
- Closure before risk acceptance returns 409.
- The Management of Change uses the documented six-state flow, not the requested nine-stage model.

State these clearly if the committee asks; do not claim they were demonstrated live.

## 6. Presenter notes

- Keep technical terms plain: "risk score", "category", "verified", "evidence submitted".
- The 5×5 matrix numbers: score = likelihood × severity; thresholds Low 1–4, Medium 5–12, High 15–25.
- Never say the system is certified or regulatory-approved.
