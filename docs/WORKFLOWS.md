# Workflow Reference

Every status change is performed by a dedicated endpoint with explicit guards. There is no generic “set status” field for reports, hazards, actions, or change requests. Invalid transitions return **409 Conflict** with a descriptive message.

> **Core safety principle:** verifying or closing an action never edits the recorded risk. Residual risk is a separate assessment made after mitigation is verified.

---

## 1. Safety report

```
                 ┌──────────────┐
   create ──────▶│  submitted   │
                 └──────┬───────┘
                        │ start-review (report:review)
                        ▼
                 ┌──────────────┐
                 │ under_review │
                 └──────┬───────┘
                        │ review (report:review)
          ┌─────────────┴──────────────────┐
          │ disposition = hazard_indication│ disposition = not_safety_related
          │ or safety_concern              │
          ▼                                ▼
   ┌────────────┐                    ┌──────────┐
   │ classified │                    │  closed  │
   └────────────┘                    └──────────┘
```

| Operation | Allowed from | Permission | Effect |
| --- | --- | --- | --- |
| Create | — | `report:create` | `submitted`; department must be own for scoped roles |
| Start review | `submitted` | `report:review` | `under_review`; reviewer set |
| Review | `submitted` or `under_review` | `report:review` | Records disposition/notes; `hazard_indication` or `safety_concern` → `classified`; `not_safety_related` → `closed` |

Notes:

- Reviewing directly from `submitted` is allowed (start-review is optional).
- A reviewed/closed report cannot be reviewed again (`409`).
- `rejected` exists in the enum but is not set by the current review endpoint.
- Reports do not have to be linked to a hazard. A report may link to zero, one, or many hazards.

---

## 2. Hazard lifecycle

```
 ┌──────┐  initial assessment   ┌──────────────────┐
 │ open │ ────────────────────▶ │ under_assessment │
 └──┬───┘                       └────────┬─────────┘
    │                                    │ create safety action
    │ create safety action               │ (requires initial assessment)
    └────────────────┬───────────────────┘
                     ▼
          ┌────────────────────────┐
          │ mitigation_in_progress │
          └───────────┬────────────┘
                      │ last active action verified
                      ▼
          ┌────────────────────────┐
          │  mitigation_verified   │
          └───────────┬────────────┘
                      │ residual assessment
                      │ (≥1 verified, no unverified non-cancelled actions)
                      ▼
          ┌────────────────────────┐
          │   residual_assessed    │
          └───────────┬────────────┘
                      │ accept-risk (high: AM only)
                      ▼
          ┌────────────────────────┐
          │     risk_accepted      │
          └───────────┬────────────┘
                      │ close (all actions verified/cancelled, residual exists)
                      ▼
                 ┌──────────┐
                 │  closed  │
                 └──────────┘
```

| Operation | Allowed from | Permission | Effect / guard |
| --- | --- | --- | --- |
| Create hazard | — | `hazard:create` | `open`; optional linked reports must be accessible and in the same department for scoped users |
| Update hazard | any except `closed` | `hazard:update` | `409` if closed; department/location validated |
| Link report | any except `closed` | `hazard:update` | Report must be visible; no duplicates; same department for scoped users |
| Create initial assessment | `open` or `under_assessment` | `risk:assess` | Computes score/category; sets `under_assessment` |
| Create safety action | any except `risk_accepted`/`closed` | `action:create` | Requires an initial assessment; sets `mitigation_in_progress` |
| Verify last active action | `mitigation_in_progress`/`mitigation_verified` | `action:verify` | Sets `mitigation_verified` only when no non-verified/non-cancelled actions remain |
| Create residual assessment | `mitigation_in_progress` or `mitigation_verified` | `risk:assess` | Requires initial assessment, ≥1 verified action, and all non-cancelled actions verified; sets `residual_assessed` |
| Accept risk | `residual_assessed` | `risk:accept` | Records acceptance; high residual only AM; sets `risk_accepted` |
| Close hazard | `risk_accepted` | `hazard:close` | Requires a residual assessment and all actions verified/cancelled; stores closer/time/notes and audit event |

### Why initial assessment is mandatory first

Mitigation actions are a response to assessed risk. Creating a hazard-linked action before an initial assessment returns:

```text
409  Record an initial risk assessment before creating mitigation actions
```

The hazard detail UI hides/disables action creation in that state and explains the requirement.

### Why residual risk is separate

- Verification updates the action and, when appropriate, the hazard status.
- It **does not** modify the initial likelihood/severity/score.
- The residual assessment is a new `risk_assessments` row of type `residual`.
- The latest initial and latest residual assessments are shown side by side, so risk reduction is visible and auditable.

---

## 3. Safety action

```
 ┌──────┐  progress update   ┌─────────────┐  evidence   ┌───────────────────┐
 │ open │ ─────────────────▶ │ in_progress │ ──────────▶ │ evidence_submitted│
 └──┬───┘                    └──────┬──────┘             └─────────┬─────────┘
    │                               │                              │
    │ evidence                      │ verify = rejected            │ verify = verified
    └───────────────────────────────┼──────────────────────────────┤
                                    │                              ▼
                                    │                        ┌──────────┐
                                    └───────────────────────▶│ verified │
                                                             └──────────┘
```

| Operation | Allowed from | Permission | Effect / guard |
| --- | --- | --- | --- |
| Create | — | `action:create` | Must link a hazard or an audit finding; hazard-linked actions require initial assessment; owner must exist |
| Update title/description/owner/due date | not `verified`/`cancelled` | `action:update` | Technicians only for assigned actions |
| Update progress | not `verified`/`cancelled` | `action:update` | `open`/`in_progress` → `in_progress`; if already `evidence_submitted`, status remains until verification |
| Submit evidence | not `verified`/`cancelled` | `action:update` | Sets progress 100 and `evidence_submitted` |
| Verify | `evidence_submitted` | `action:verify` | Owner cannot verify own action; `verified` closes action, closes linked finding, and may set hazard `mitigation_verified` |
| Reject evidence | `evidence_submitted` | `action:verify` | Returns to `in_progress`; clears completion time |
| Cancel | — | — | `cancelled` is modelled and respected by residual/closure rules, but no cancellation endpoint is exposed in this prototype |

Evidence requires a summary of at least 10 characters and accepts an optional external reference.

### Verification side effects

On **verified**:

1. Action status becomes `verified`, `verified_by`/`verified_at` are recorded.
2. If the action is linked to an audit finding, that finding is set to `closed`.
3. If the action belongs to a hazard and no active (non-verified, non-cancelled) actions remain, the hazard becomes `mitigation_verified`.

On **rejected**:

1. Status returns to `in_progress`.
2. `completed_at` is cleared.
3. Verification notes are stored.
4. No hazard status reduction is inferred.

---

## 4. Management of change

```
 ┌───────┐  submit   ┌───────────┐  start-review   ┌──────────────┐
 │ draft │ ────────▶ │ submitted │ ──────────────▶ │ under_review │
 └───┬───┘           └─────┬─────┘                 └──────┬───────┘
     │                     │                              │
     │ authorize           │ authorize                    │ authorize
     │ (approved)          │ (approved)                   │ (approved)
     └─────────────────────┴──────────────────────────────┘
                           │
                           ▼
                    ┌────────────┐   implement   ┌─────────────┐
                    │ authorized │ ────────────▶ │ implemented │
                    └────────────┘               └──────┬──────┘
                                                        │ post-review
                                                        ▼
                                              ┌────────────────────────┐
                                              │ post_review_completed  │
                                              └────────────────────────┘

  authorize (rejected) from submitted/under_review ──▶ rejected
```

| Operation | Allowed from | Permission | Effect / guard |
| --- | --- | --- | --- |
| Create | — | `moc:create` | `draft`; optional linked hazards |
| Edit | `draft` | `moc:create` | `409` otherwise |
| Link hazard | `draft` or `submitted` | `moc:create` | No duplicates; hazard must be accessible |
| Submit | `draft` | `moc:create` | `submitted` |
| Start review | `submitted` | `moc:authorize` | `under_review` |
| Authorize | `submitted` or `under_review` | `moc:authorize` | Requires ≥1 linked hazard and an initial assessment for every linked hazard; approved → `authorized`, rejected → `rejected` |
| Implement | `authorized` | `moc:implement` | Records notes/time; `implemented` |
| Post-review | `implemented` | `moc:implement` | Records notes/date; `post_review_completed` |

Authorization can be performed directly from `submitted`; starting review is optional. A rejected change is terminal in this prototype; create a new request to try again.

Authorization failures name the problem explicitly:

```text
409  At least one linked hazard is required before a change can be authorized
409  Initial risk assessment is missing for: HAZ-2026-0004
```

---

## 5. Audits and findings

### Audit

```
planned ──▶ in_progress ──▶ completed
   │             │
   └─────────────┴──────────▶ completed (direct update allowed)
```

- Create: `audit:manage`; starts `planned`; auditor must exist.
- Update: `audit:manage`; sets status, summary, and completion date.
- A completed audit cannot be reopened (`409`); other status changes are allowed by the endpoint.
- Findings can be added in any audit state.

### Finding

```
open ──▶ closed
```

- Create: `audit:manage`; severity `low`/`medium`/`high`; starts `open`.
- Close: `audit:manage`.
- If the finding has a linked corrective action, that action must be `verified` first (`409`).
- Verifying the corrective action through the action endpoint also closes the finding.

---

## 6. SPIs

- Create indicator: `assurance:manage`; code is normalized to uppercase and must be unique.
- Add measurement: `assurance:manage`; one measurement per `(spi_id, period)`.
- No update/delete endpoints; corrections would require a new period or direct database administration (outside the UI).
- Target status is computed:
  - `higher_is_better`: on target when latest ≥ target.
  - `lower_is_better`: on target when latest ≤ target.
  - `no_target` when no target or no measurement exists.

---

## 7. Safety promotion

### Bulletin

```
draft ──▶ published
```

- Create with `publish = false` → `draft`; with `publish = true` → `published`.
- Publish endpoint: `draft → published`; publishing again returns `409`.
- Non-managers only see `published` bulletins.

### Campaign

- Create with `planned`, `active`, or `completed`.
- Status update endpoint accepts any of the three values; there is no transition graph beyond that.
- Visible to all authenticated users; management requires `promotion:manage`.

### Training

- Create/update require `promotion:manage`.
- Non-managers see only their own training records.
- Computed status: `scheduled` (no completion date), `expired` (expiry before today), else `completed`.

---

## 8. Dashboard behaviour

The overview is computed on each request from database records:

- Report counts are filtered by role, department, and confidentiality.
- Hazard counts are scoped and risk distribution uses the **latest assessment per open hazard**.
- Action counts exclude verified/cancelled; overdue means due before today and not verified/cancelled.
- Reporting trend covers the current month and five preceding months.
- SPI summary uses active indicators and computed target status.
- Recent activity uses the audit log for roles with `auditlog:read` or `report:review`; other users see their recent reports.

No dashboard number is hard-coded or fabricated in the frontend.
