# NileSky SMS Demo — Narration Script (Timed)

> **Earlier narration draft.** The completed LinkedIn demo uses on-screen captions and has no narration audio. This script belongs to the earlier proposed 5–8 minute cut; see [the current production report](NileSky_SMS_Video_Production_Report.md).

**Target:** 5–8 minutes (planned 6:45).\
**Tone:** Clear, professional, academic.\
**Rule:** Describes actual implemented behavior and fictional demo data only.

## 0:00–0:25 — Opening
"NileSky SMS is an academic Safety Management System prototype built for a fictional maintenance, repair, and overhaul organization called NileSky Technical Services. This demonstration uses fictional seeded data and a read-only walkthrough of the real running application. It is not ICAO or ECAA certified and not production-ready."

## 0:25–0:55 — Context and sign-in
"The goal is to show how safety information can move through a controlled, auditable workflow. I am signing in with a demo account using the role-based login page. The application enforces access on the server, so each role sees only the functions and records it is permitted to use."

## 0:55–1:35 — Dashboard
"This is the Safety Overview dashboard. It summarizes the current demo baseline: total reports, reports awaiting review, open hazards, high-risk hazards, pending actions, and overdue items. Below it we can see a recent risk profile, the latest safety performance indicator measurements, and quick links to key safety tasks. These values come from the database, not from hard-coded mockups."

## 1:35–2:15 — Safety reporting
"In Safety Reports, staff can submit and review safety reports. I am opening report RPT-2026-0006, titled 'Incorrect part tag found at receiving inspection'. This is a fictional classified report. It records the reporter, department, confidentiality flag, review status, and the linked hazard. The report was reviewed and classified as a hazard indication, which connects the report to hazard management."

## 2:15–2:50 — Hazard register
"The Hazard Register shows the hazards tracked by the organization. We can see open, assessed, and closed hazards with their risk scores and owners. The selected case for this demo is HAZ-2026-0004, 'Incorrect part identification during receiving'. It is an existing closed record, and we will use it to show the full lifecycle."

## 2:50–3:35 — Risk assessment
"On the hazard detail page, the system records the initial 5-by-5 risk assessment. For this hazard, likelihood is 2 and severity is 4, giving a score of 8, which is medium risk. The matrix is project-defined for this academic prototype. An initial assessment is required before a mitigation action can be created, which prevents treating a hazard without first evaluating its risk."

## 3:35–4:15 — Mitigation action
"The mitigation action for this hazard is ACT-2026-0005, 'Introduce independent part-tag verification at receiving'. The action has an owner, due date, description, progress, and evidence reference. After evidence was submitted, the action was independently verified. The system enforces a key control here: the person who verifies an action cannot be the same person who owns it."

## 4:15–4:45 — Residual risk and closure
"After mitigation was verified, a residual risk assessment was recorded. The residual score is 1 by 4, or 4, which is low. Because the residual risk is low, it can be accepted by an authorized safety role. The hazard was then closed with closure notes. A high residual risk would require Accountable Manager acceptance, and the hazard cannot be closed before acceptance."

## 4:45–5:25 — Management of Change
"The Management of Change module tracks operational changes. The demo includes three change requests in different states. NileSky implements a documented six-state MOC flow: draft, submitted, under review, approved, implemented, and post-review completed. This is an important transparency point: the full nine-stage model was originally requested, but the current accepted implementation uses this six-state flow and records that as a limitation."

## 5:25–6:10 — Safety assurance and promotion
"Safety Assurance shows six safety performance indicators with their latest measurement status, calculated as on target or off target. It also shows audits and findings. Safety Promotion contains bulletins and campaigns; published items are visible to users, while draft bulletins remain restricted to managers. Together, these modules support monitoring, learning, and communication."

## 6:10–6:45 — Closing
"Finally, the Administration page confirms the system is in demo mode with 43 operational records and that demo loading is unavailable because data already exists. NileSky SMS demonstrates a structured, auditable SMS workflow with real role-based controls and enforced lifecycle rules. It is an academic prototype using fictional data, aligned conceptually with ICAO SMS principles, but not certified and not intended for production use."
