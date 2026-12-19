# Risk Assessment Method (5 × 5)

NileSky SMS uses a project-defined **5 × 5** risk matrix. The thresholds are academic design decisions for this prototype and are **not** presented as universal ICAO, EASA, or ECAA values.

The live definition is exposed by `GET /api/risk/criteria`, and the backend computes every score and category from the same functions used by the frontend matrix.

---

## 1. Likelihood scale

| Value | Label | Description |
| :---: | --- | --- |
| 1 | Rare | May occur only in exceptional circumstances |
| 2 | Unlikely | Could occur at some time |
| 3 | Possible | Might occur at some time |
| 4 | Likely | Will probably occur in most circumstances |
| 5 | Almost Certain | Expected to occur in most circumstances |

## 2. Severity scale

| Value | Label | Description |
| :---: | --- | --- |
| 1 | Negligible | No meaningful safety effect |
| 2 | Minor | Limited local effect, no injury |
| 3 | Moderate | Significant disruption or minor injury potential |
| 4 | Major | Serious injury or substantial aircraft/equipment damage potential |
| 5 | Catastrophic | Multiple fatalities or hull loss potential |

---

## 3. Matrix

Score = likelihood × severity. Rows are likelihood (5 highest); columns are severity (5 highest).

| L \ S | **1 Negligible** | **2 Minor** | **3 Moderate** | **4 Major** | **5 Catastrophic** |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **5 Almost Certain** | 5 M | 10 M | 15 **H** | 20 **H** | 25 **H** |
| **4 Likely** | 4 L | 8 M | 12 M | 16 **H** | 20 **H** |
| **3 Possible** | 3 L | 6 M | 9 M | 12 M | 15 **H** |
| **2 Unlikely** | 2 L | 4 L | 6 M | 8 M | 10 M |
| **1 Rare** | 1 L | 2 L | 3 L | 4 L | 5 M |

**L** = Low, **M** = Medium, **H** = High.

### Category thresholds

| Category | Score range | Interpretation |
| --- | --- | --- |
| Low | 1–4 | Broadly acceptable for the prototype; continue normal controls and monitoring |
| Medium | 5–12 | Tolerable only with documented controls and management attention |
| High | 15–25 | Intolerable without accountable-level acceptance after mitigation |

Scores 13 and 14 cannot be produced by any integer pair from 1–5, so the gap between Medium (maximum 12) and High (minimum 15) has no practical effect.

---

## 4. Assessment workflow

### 4.1 Initial assessment

- Recorded before mitigation actions.
- Required fields: likelihood (1–5), severity (1–5), rationale (at least 10 characters), optional assessment date.
- The backend calculates `risk_score`, `risk_category`, assessor, date, and audit event.
- Sets hazard status to `under_assessment`.
- Allowed only while the hazard is `open` or `under_assessment`.
- Once mitigation actions exist, another initial assessment is blocked by the workflow because the hazard is no longer in an allowed state.

### 4.2 Mitigation

- Safety actions are created against the assessed hazard.
- Hazard status becomes `mitigation_in_progress`.
- Actions require evidence and independent verification.
- Verification never edits the initial assessment.

### 4.3 Residual assessment

- Recorded only after mitigation, while the hazard is `mitigation_in_progress` or `mitigation_verified`.
- Requires an existing initial assessment.
- Requires at least one **verified** action with evidence.
- Requires that **all non-cancelled actions are verified**; no open or in-progress work may remain.
- Sets hazard status to `residual_assessed`.
- The residual score/category is stored as a new assessment row, leaving the initial assessment intact.

### 4.4 Acceptance

- Allowed only from `residual_assessed`.
- Requires a justification of at least 10 characters.
- The acceptance references the specific residual assessment.
- Low/medium residual risk: Accountable Manager or Safety Manager (`risk:accept`).
- High residual risk: **Accountable Manager only**; any other role receives `403`.
- Sets hazard status to `risk_accepted`.

### 4.5 Closure

- Allowed only from `risk_accepted`.
- Requires a residual assessment.
- Requires every action to be verified or cancelled.
- Records closer, timestamp, closure notes, and audit event.
- Sets hazard status to `closed`.
- Closed hazards cannot be edited or receive new report links.

---

## 5. Control expectations

The prototype records actions but does not enforce a control hierarchy. The SMS Manual describes the expected preference order:

1. **Eliminate** the hazard (design change, remove the task).
2. **Substitute** with a lower-risk alternative.
3. **Engineering controls** (guards, interlocks, lighting, containment).
4. **Administrative controls** (procedures, checklists, training, sign-off).
5. **Personal protective equipment** as a last layer.

Each action records title, description, type (`mitigation`, `corrective`, `preventive`), owner, due date, progress, evidence, and verification.

---

## 6. Worked example (demo data)

Hazard **H1** “FOD contamination in the main hangar bay”:

| Stage | Likelihood | Severity | Score | Category |
| --- | :---: | :---: | :---: | --- |
| Initial | 4 | 3 | 12 | Medium |
| Residual (after two verified actions) | 2 | 3 | 6 | Medium |

The reduction is recorded as two separate assessments. The initial score remains 12 in the audit history. Acceptance and closure decisions reference the residual assessment.

Hazard **H4** “Incorrect part identification during receiving”:

| Stage | Likelihood | Severity | Score | Category |
| --- | :---: | :---: | :---: | --- |
| Initial | 2 | 4 | 8 | Medium |
| Residual | 1 | 4 | 4 | Low |

H4 is the demo hazard that is closed: residual risk is low, accepted, the action is verified, and closure requirements are met.

---

## 7. Design rationale

- A 5 × 5 matrix is simple enough for an academic prototype while still exercising real risk decisions.
- Separate initial and residual assessments make risk reduction explicit and auditable.
- Requiring verified actions before residual assessment prevents “paper mitigation”.
- Restricting high residual acceptance to the Accountable Manager models accountability at the top of the organization.
- Acceptance is separated from assessment: the assessor and acceptor can be different roles.
- Closure requires acceptance, so a hazard cannot disappear without a documented decision.
