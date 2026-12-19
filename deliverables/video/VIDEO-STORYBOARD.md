# NileSky SMS Demo — Video Storyboard

> **Earlier long-form planning draft.** This 5–8 minute storyboard predates the completed LinkedIn demo. The current deliverable is [NileSky_SMS_LinkedIn_Demo.mp4](NileSky_SMS_LinkedIn_Demo.mp4), a 76-second captioned video; see [its production report](NileSky_SMS_Video_Production_Report.md) for the shots actually recorded.

**Target file (requested):** `deliverables/video/NileSky_SMS_Demo.mp4`\
**Status:** This proposed long-form cut was not produced; it is superseded by the completed LinkedIn demo linked above.\
**Duration target:** 5–8 minutes (planned 6:45).\
**Recording mode:** Read-only walkthrough of the real running application using existing seeded demo records. No records created/updated/deleted. No passwords shown.

## Environment limitation (why MP4 was not produced)
- Screen/video recording/encoding tools are not available in this environment (`ffmpeg` not installed; no screen recorder API/tool exposed).
- The browser tool can capture real screenshots and inspect the live UI, but it cannot produce a timed video file with narration audio.
- To avoid a fake deliverable, no MP4 was fabricated. Instead this package includes real screenshots, an ordered shot list, and a timed narration script.

## What is needed to generate the MP4
1. A screen recorder (OBS Studio, Windows Game Bar, or `ffmpeg` desktop capture) on a machine that can display the app.
2. The demo stack running (`docker compose up -d`) with the existing seeded baseline (do not reseed/reset).
3. Record at 1920x1080 (or 1366x768 minimum), browser zoom 100%, hide devtools/terminal.
4. Follow the shot list below using read-only navigation only.
5. Record narration from `VIDEO-NARRATION.md` (or use local TTS to render WAV and mux with `ffmpeg`).
6. Export as H.264 MP4, AAC audio, ~6–8 minutes, and save as `deliverables/video/NileSky_SMS_Demo.mp4`.

## Shot list (ordered)

| # | Time | Screen / action | Screenshot asset | Narration cue |
|---|---:|---|---|---|
| 1 | 0:00–0:25 | Title card: "NileSky SMS — Safety Management System (Academic Prototype)". Show fictional MRO name and disclaimer. | `deliverables/visuals/sms-components.png` (title background) / PPT title | Opening identity + disclaimer |
| 2 | 0:25–0:55 | Login page (`/login`), show role-based demo accounts (do not show password). Sign in as Accountable Manager via demo button. | `deliverables/screenshots/01-dashboard-overview.jpg` (post-login landing) | Fictional MRO context |
| 3 | 0:55–1:35 | Dashboard/Overview (`/overview`): KPI cards, risk profile, recent activity, SPI snapshot. | `deliverables/screenshots/01-dashboard-overview.jpg` | Dashboard walkthrough |
| 4 | 1:35–2:15 | Safety Reports list (`/reports`) then open RPT-2026-0006 (`/reports/6`). Show classified/confidential report and linked hazard. | `deliverables/screenshots/02-safety-reports-list.jpg`, `deliverables/screenshots/03-safety-report-details.jpg` | Safety Reporting |
| 5 | 2:15–2:50 | Hazard Register (`/hazards`) showing HAZ-2026-0001..0005. | `deliverables/screenshots/04-hazard-register.jpg` | Hazard Register |
| 6 | 2:50–3:35 | Hazard detail (`/hazards/4`): HAZ-2026-0004, initial assessment, lifecycle status/timeline. Scroll to show residual/acceptance/closure. | `deliverables/screenshots/05-hazard-details.jpg`, `deliverables/screenshots/06-risk-assessment.jpg` | Risk assessment & 5x5 |
| 7 | 3:35–4:15 | Safety Actions list (`/actions`) then action detail (`/actions/5`) showing owner, evidence, independent verification. | `deliverables/screenshots/07-safety-actions.jpg`, `deliverables/screenshots/08-action-details.jpg` | Mitigation actions |
| 8 | 4:15–4:45 | Return to hazard detail / action context: point out residual risk (1x4=4 Low), acceptance, closure. | `deliverables/screenshots/06-risk-assessment.jpg`, `deliverables/screenshots/05-hazard-details.jpg` | Residual risk & acceptance |
| 9 | 4:45–5:25 | Management of Change (`/changes`) show MOC-2026-0001/0002/0003 and six-state flow note. | `deliverables/screenshots/09-management-of-change.jpg` | MOC |
| 10 | 5:25–6:10 | Safety Assurance (`/assurance`) show SPI-01..SPI-06 statuses, audits, findings. Safety Promotion (`/promotion`) briefly. | `deliverables/screenshots/10-safety-assurance.jpg`, `deliverables/screenshots/11-safety-promotion.jpg` | Assurance & promotion |
| 11 | 6:10–6:45 | Administration (`/admin`) showing demo mode/43 records; closing card with disclaimer. | `deliverables/screenshots/12-administration.jpg`, `deliverables/visuals/system-architecture.png` | Closing summary |

## On-screen rules
- Use real browser UI only. No devtools, no terminal, no secrets.
- Use existing seeded records only. Do not submit forms or change workflow states.
- Keep mouse movement smooth; pause 1–2 seconds on key fields.
- If a page requires a role not currently signed in, sign out and use the appropriate demo-account button; do not type or display passwords.
